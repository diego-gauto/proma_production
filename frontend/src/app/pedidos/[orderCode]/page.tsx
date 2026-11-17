"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AppTopBar } from "../../../components/layout/AppTopBar/AppTopBar";
import { LoginResponse } from "../../../lib/api/client";
import { confirmCustomerOrder, createCustomerOrderOperation, CustomerOrder, getCustomerOrder, registerOperationLoad } from "../../../lib/api/customer-orders.api";
import styles from "../Pedidos.module.css";

function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return "Sin definir";
  return withTime ? new Date(value).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" }) : new Date(value).toLocaleDateString("es-AR", { dateStyle: "short" });
}

function daysSince(value: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));
}

function getStoredSession(): LoginResponse | null {
  const raw = window.localStorage.getItem("proma-session");
  if (!raw) return null;
  try { return JSON.parse(raw) as LoginResponse; } catch { return null; }
}

function operationLabel(type: "CORTE" | "PROCESO" | "PREPARACION"): string {
  return type === "CORTE" ? "Orden de corte" : type === "PROCESO" ? "Orden de proceso" : "Orden de preparación";
}

export default function PedidoDetailPage() {
  const params = useParams<{ orderCode: string }>();
  const code = Array.isArray(params.orderCode) ? params.orderCode[0] : params.orderCode;
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [session, setSession] = useState<LoginResponse | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function reload(current: LoginResponse, id: string) {
    setOrder(await getCustomerOrder(current.accessToken, id));
  }

  useEffect(() => {
    const current = getStoredSession();
    if (!current || !code) return;
    setSession(current);
    void getCustomerOrder(current.accessToken, decodeURIComponent(code))
      .then(setOrder)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudo cargar el pedido."));
  }, [code]);

  const total = useMemo(() => order?.items.reduce((sum, item) => sum + item.requestedQuantity, 0) ?? 0, [order]);
  const completed = useMemo(() => order?.items.reduce((sum, item) => sum + item.completedQuantity, 0) ?? 0, [order]);
  const percentage = total ? Math.round((completed / total) * 100) : 0;

  async function confirm() {
    if (!session || !order) return;
    setSaving(true);
    try { setOrder(await confirmCustomerOrder(session.accessToken, order.id)); }
    catch (reason: unknown) { setError(reason instanceof Error ? reason.message : "No se pudo confirmar el pedido."); }
    finally { setSaving(false); }
  }

  async function generateOperation(itemId: string, quantity: number) {
    if (!session || !order) return;
    const requested = window.prompt("Cantidad de esta orden", String(quantity));
    const value = Number(requested);
    if (!Number.isInteger(value) || value <= 0) return;
    try {
      await createCustomerOrderOperation(session.accessToken, itemId, value);
      await reload(session, order.id);
    } catch (reason: unknown) { setError(reason instanceof Error ? reason.message : "No se pudo generar la orden."); }
  }

  async function registerLoad(operationId: string, remaining: number) {
    if (!session || !order) return;
    const loaded = window.prompt("Cantidad completada", String(remaining));
    const value = Number(loaded);
    if (!Number.isInteger(value) || value <= 0) return;
    try {
      await registerOperationLoad(session.accessToken, operationId, value);
      await reload(session, order.id);
    } catch (reason: unknown) { setError(reason instanceof Error ? reason.message : "No se pudo registrar la carga."); }
  }

  function logout() {
    window.localStorage.removeItem("proma-session");
    window.location.assign("/");
  }

  if (!order) {
    return <main className={styles.page}><AppTopBar activeSection="orders" userFullName={session?.user.fullName} userEmail={session?.user.email} onLogout={logout} /><p className={styles.error}>{error || "Cargando pedido..."}</p></main>;
  }

  return (
    <main className={styles.page}>
      <AppTopBar activeSection="orders" userFullName={session?.user.fullName} userEmail={session?.user.email} onLogout={logout} />
      <div className={styles.detailShell}>
        <Link className={styles.backLink} href="/pedidos">← Volver a pedidos</Link>
        <header className={styles.detailHeader}>
          <div><h1>{order.internalCode}</h1><p>{order.client.businessName}</p></div>
          <div className={styles.detailHeaderActions}>{order.status === "BORRADOR" ? <button className={styles.primaryButton} type="button" onClick={() => void confirm()} disabled={saving}>{saving ? "Confirmando…" : "Confirmar pedido"}</button> : null}<span className={styles.status + " " + styles[order.status.toLowerCase()]}>{order.status}</span></div>
        </header>

        <section className={styles.infoGrid}>
          <div><span>Cliente</span><strong>{order.client.businessName}</strong></div>
          <div><span>Alta</span><strong>{formatDate(order.createdAt, true)}</strong></div>
          <div><span>Días transcurridos</span><strong>{daysSince(order.createdAt)}</strong></div>
          <div><span>Despacho probable</span><strong>{formatDate(order.probableDispatchAt)}</strong></div>
          <div><span>Creado por</span><strong>{order.createdBy.fullName}</strong></div>
          <div><span>Referencia externa</span><strong>{order.externalCode || "Sin referencia"}</strong></div>
        </section>

        <section className={styles.detailPanel}>
          <div className={styles.detailPanelHeader}><div><h2>Composición del pedido</h2><p>{order.items.length} ítems · {completed} de {total} unidades completadas</p></div><div className={styles.detailProgress}><strong>{percentage}%</strong><div className={styles.progressTrack}><span style={{ width: String(percentage) + "%" }} /></div></div></div>
          <div className={styles.itemsTable}>
            <div className={styles.itemsTableHead}><span>Artículo</span><span>Solicitado</span><span>Completado</span><span>Estado</span><span>Órdenes</span><span /></div>
            {order.items.map((item) => <article className={styles.itemRow} key={item.id}>
              <div><strong>{item.article.name}</strong><small>{item.article.code}</small></div>
              <strong>{item.requestedQuantity}</strong>
              <strong>{item.completedQuantity}</strong>
              <span className={styles.status + " " + styles[item.status.toLowerCase()]}>{item.status.replace("_", " ")}</span>
              <div className={styles.operationList}>{item.operations.length ? item.operations.map((operation) => <span key={operation.id}>{operation.internalCode} · {operation.completedQuantity}/{operation.requestedQuantity} · {operationLabel(operation.operationType)}</span>) : <small>Sin órdenes generadas</small>}</div>
              <button className={styles.secondaryButton} type="button" onClick={() => void generateOperation(item.id, Math.max(1, item.requestedQuantity - item.completedQuantity))}>{item.operations.length ? "Nueva orden" : "Generar orden"}</button>
              {item.operations.length ? <div className={styles.loadList}>{item.operations.filter((operation) => operation.status !== "LISTO").map((operation) => <button key={operation.id} type="button" onClick={() => void registerLoad(operation.id, operation.requestedQuantity - operation.completedQuantity)}>Cargar {operation.internalCode}</button>)}</div> : null}
            </article>)}
          </div>
        </section>
        {order.notes ? <section className={styles.notesPanel}><span>Notas</span><p>{order.notes}</p></section> : null}
        {error ? <p className={styles.error}>{error}</p> : null}
      </div>
    </main>
  );
}
