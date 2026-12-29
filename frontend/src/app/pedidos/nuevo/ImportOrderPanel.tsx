"use client";

import { useEffect, useMemo, useState } from "react";
import { createImportedCustomerOrder, importCustomerOrderPdf, ParsedPdfOrder } from "../../../lib/api/customer-orders.api";
import { LoginResponse } from "../../../lib/api/client";
import { ArticleMaster, ClientMaster, createMaster, listMasters } from "../../../lib/api/masters.api";
import { serializeImportedItemNotes } from "../../../lib/orders/import-order.helpers";
import styles from "../Pedidos.module.css";

type ImportLine = ParsedPdfOrder["items"][number] & { article?: ArticleMaster };

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();
}

export function ImportOrderPanel({ session, onManual, autoOpen = false, compact = false }: { session: LoginResponse | null; onManual: () => void; autoOpen?: boolean; compact?: boolean }) {
  const [clients, setClients] = useState<ClientMaster[]>([]);
  const [articles, setArticles] = useState<ArticleMaster[]>([]);
  const [parsed, setParsed] = useState<ParsedPdfOrder | null>(null);
  const [client, setClient] = useState<ClientMaster | null>(null);
  const [lines, setLines] = useState<ImportLine[]>([]);
  const [dispatch, setDispatch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!session) return;
    void Promise.all([
      listMasters<ClientMaster>("clients", session.accessToken, "", 1, 100),
      listMasters<ArticleMaster>("articles", session.accessToken, "", 1, 100),
    ]).then(([clientResponse, articleResponse]) => {
      setClients(clientResponse.items);
      setArticles(articleResponse.items);
    }).catch((reason) => setError(reason instanceof Error ? reason.message : "No se pudieron cargar los maestros."));
  }, [session]);

  useEffect(() => {
    if (!autoOpen) return;
    const timer = window.setTimeout(() => document.getElementById("import-pdf-input")?.click(), 0);
    return () => window.clearTimeout(timer);
  }, [autoOpen]);

  const total = useMemo(() => lines.reduce((sum, line) => sum + line.requestedQuantity, 0), [lines]);

  async function processFile(file: File) {
    if (!session) return;
    setLoading(true);
    setError("");
    try {
      const draft = await importCustomerOrderPdf(session.accessToken, file);
      const selectedClient = clients.find((item) => normalize(item.businessName) === normalize(draft.clientBusinessName));
      const importedLines: ImportLine[] = draft.items.map((item) => ({
        ...item,
        article: articles.find((candidate) => normalize(candidate.code) === normalize(item.articleCode)),
      }));
      setParsed(draft);
      setDispatch(draft.deliveryDate ?? "");
      setClient(selectedClient ?? null);
      setLines(importedLines);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo importar el pedido.");
      setParsed(null);
      setLines([]);
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    if (!session || !parsed || !dispatch || !lines.length) {
      setError("Indicá la fecha estimada de entrega.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const selectedClient = client ?? await createMaster<ClientMaster>("clients", session.accessToken, {
        businessName: parsed.clientBusinessName,
        taxId: "PDF-" + Date.now(),
      });
      const items = [];
      for (const line of lines) {
        const article = line.article ?? await createMaster<ArticleMaster>("articles", session.accessToken, {
          code: line.articleCode,
          name: line.description,
          description: line.description,
          operationType: "CORTE",
        });
        items.push({
          articleId: article.id,
          requestedQuantity: line.requestedQuantity,
          notes: serializeImportedItemNotes(line.color, line.sizes),
          sizes: Object.entries(line.sizes).map(([label, quantity], sortOrder) => ({ label, quantity, sortOrder: sortOrder + 1 })),
        });
      }
      await createImportedCustomerOrder(session.accessToken, {
        clientId: selectedClient.id,
        externalCode: parsed.externalCode,
        orderDate: parsed.orderDate,
        probableDispatchAt: new Date(dispatch + "T12:00:00").toISOString(),
        items,
      });
      window.location.assign("/pedidos");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo crear el pedido.");
      setSaving(false);
    }
  }

  if (compact && !parsed) {
    return (
      <section className={styles.entryChoice}>
        <h1>Nuevo pedido</h1>
        <div className={styles.importDropzone}>
          <button type="button" className={styles.importDropzoneAction} disabled={loading} onClick={() => document.getElementById("import-pdf-input")?.click()}>
            {loading ? "Leyendo PDF…" : "Importar pedido desde archivo"}
          </button>
          <input id="import-pdf-input" type="file" accept=".pdf,application/pdf" disabled={loading} onChange={(event) => { const file = event.target.files?.[0]; if (file) void processFile(file); }} />
        </div>
        <button type="button" className={styles.manualEntryLink} onClick={onManual}>Crear Pedido Manualmente</button>
      </section>
    );
  }

  return (
    <section className={styles.importOrderPanel}>
      {!parsed && <div className={styles.importOrderIntro}>
        <span className={styles.eyebrow}>Nuevo pedido</span>
        <h1>Importar pedido</h1>
        <p>Seleccioná el PDF del pedido. Se extraen el cliente, las fechas, el número completo, los productos, colores y cantidades por talle.</p>
      </div>}
      {!parsed && <div className={styles.importOrderPicker}>
        <label className={styles.importFileButton}>
          {loading ? "Leyendo PDF…" : "Seleccionar archivo PDF"}
          <input id="import-pdf-input" type="file" accept=".pdf,application/pdf" disabled={loading} onChange={(event) => { const file = event.target.files?.[0]; if (file) void processFile(file); }} />
        </label>
        <button type="button" className={styles.manualEntryLink} onClick={onManual}>Ingreso manual</button>
      </div>}
      {error && <p className={styles.error}>{error}</p>}
      {parsed && <div className={styles.importPreview}>
        <div className={styles.importConfirmationIntro}><h1>Confirmar pedido</h1><p>{parsed.deliveryDate ? "Revisá los datos del pedido antes de confirmarlo." : "Completá la fecha de entrega antes de confirmar."}</p></div>
        <div className={styles.importSummary}>
          <div><span>Cliente</span><strong>{client?.businessName ?? parsed.clientBusinessName}</strong></div>
          <div><span>Fecha del pedido</span><strong>{parsed.orderDate}</strong></div>
          <div><span>Fecha de entrega</span><strong>{dispatch || "Pendiente de completar"}</strong></div>
          <div><span>Número de pedido</span><strong>{parsed.externalCode}</strong></div>
          <div><span>Total de productos</span><strong>{total}</strong></div>
        </div>
        <div className={styles.importProducts}>
          {lines.map((line) => <article key={line.article?.id ?? line.articleCode} className={styles.importProduct}>
            <header><div><span>Artículo</span><strong>{line.article?.code ?? line.articleCode}</strong></div><div><span>Descripción</span><strong>{line.article?.name ?? line.description}</strong></div><div><span>Color</span><strong>{line.color || "—"}</strong></div></header>
            <div className={styles.importSizes}>{Object.entries(line.sizes).map(([label, quantity]) => <span key={label}><small>{label}</small><b>{quantity || "—"}</b></span>)}<span className={styles.importTotal}><small>Total</small><b>{line.requestedQuantity}</b></span></div>
          </article>)}
        </div>
        <div className={styles.importDelivery}>
          {!parsed.deliveryDate && <label><span>Fecha estimada de entrega</span><input type="date" min={new Date().toISOString().slice(0, 10)} value={dispatch} onChange={(event) => setDispatch(event.target.value)} /></label>}
          <button type="button" className={styles.primaryAction} disabled={!dispatch || saving} onClick={() => void submit()}>{saving ? "Creando…" : "Confirmar pedido →"}</button>
        </div>
      </div>}
    </section>
  );
}
