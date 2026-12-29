"use client";

import { type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppTopBar } from "../../../components/layout/AppTopBar/AppTopBar";
import { LoginResponse } from "../../../lib/api/client";
import { approveCustomerOrderItem, createCustomerOrderOperation, downloadCustomerOrderCuttingSheet, markOperationTizada, CustomerOrder, CustomerOrderItem, CustomerOrderOperation, getCustomerOrder, registerOperationLoad } from "../../../lib/api/customer-orders.api";
import { FabricMaster, listMasters } from "../../../lib/api/masters.api";
import { currentCustomerOperationStage, customerOperationStageLabel } from "../../../lib/production/customer-operation-stage";
import { buildCutDetails } from "../../../lib/orders/cut-order-details";
import { getCustomerOrderApprovalActions, type CustomerOrderApprovalAction } from "../../../lib/orders/customer-order-approval-actions";
import { getCustomerOrderItemStatus } from "../../../lib/orders/customer-order-item-display";
import { getOperationSizeEntries } from "../../../lib/orders/customer-order-operation-display";
import styles from "../Pedidos.module.css";

function formatDate(value: string | null | undefined): string {
  if (!value) return "Sin definir";
  return new Date(value).toLocaleDateString("es-AR", { dateStyle: "short" });
}

function daysSince(value: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));
}

function loadSectorLabel(sectorCode: string | null | undefined): string {
  const labels: Record<string, string> = {
    CORTE: 'Corte',
    BORDADO: 'Bordado',
    ESTAMPADO: 'Estampado',
    ATRAQUE: 'Atraque',
    CONFECCION: 'Confección',
    OJAL_BOTON: 'Ojal y botón',
    PLANCHA: 'Plancha',
    TERMINACION: 'Terminación',
  };
  return labels[sectorCode ?? 'CORTE'] ?? sectorCode ?? 'Corte';
}

function getStoredSession(): LoginResponse | null {
  const raw = window.localStorage.getItem("proma-session");
  if (!raw) return null;
  try { return JSON.parse(raw) as LoginResponse; } catch { return null; }
}

type CutFabricLine = { id: string; fabricId: string; color: string; usage: string };

type CustomerOrderItemMeta = {
  color?: string | null;
  curveId?: string | null;
  sizeLabels?: string[];
  sizes?: Record<string, number | string>;
};

function parseItemMeta(notes: string | null | undefined): CustomerOrderItemMeta {
  if (!notes) return {};
  try {
    const parsed: unknown = JSON.parse(notes);
    if (typeof parsed !== "object" || parsed === null) return {};
    return parsed as CustomerOrderItemMeta;
  } catch { return {}; }
}

const approvalActionLabels: Record<CustomerOrderApprovalAction, string> = {
  PRODUCTO: "Aprobar Producto",
  BORDADO: "Aprobar Bordado",
  ESTAMPADO: "Aprobar Estampado",
};

function getSavedSizeEntries(item: CustomerOrderItem): Array<{ label: string; quantity: number }> {
  if (item.sizes?.length) {
    return [...item.sizes]
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .map(({ sizeLabel, quantity }) => ({ label: sizeLabel, quantity }));
  }
  const meta = parseItemMeta(item.notes);
  const sizes = meta.sizes ?? {};
  const labels = meta.sizeLabels ?? Object.keys(sizes);
  return labels.map((label) => ({ label, quantity: Number(sizes[label]) || 0 }));
}

function getRemainingSizeEntries(item: CustomerOrderItem, operation: CustomerOrderOperation): Array<{ label: string; quantity: number }> {
  // La cantidad de la orden es la fuente de verdad para el total: una orden LISTO no puede mostrar faltantes aunque el detalle histórico de cargas esté incompleto.
  if (operation.status === "LISTO" || operation.completedQuantity >= operation.requestedQuantity) {
    return getSavedSizeEntries(item).map(({ label }) => ({ label, quantity: 0 }));
  }
  const loadedBySize = new Map<string, number>();
  for (const load of operation.loads ?? []) {
    for (const size of load.sizes ?? []) {
      loadedBySize.set(size.sizeLabel, (loadedBySize.get(size.sizeLabel) ?? 0) + size.quantity);
    }
  }
  return getSavedSizeEntries(item).map(({ label, quantity }) => ({
    label,
    quantity: Math.max(0, quantity - (loadedBySize.get(label) ?? 0)),
  }));
}

export default function PedidoDetailPage() {
  const params = useParams<{ orderCode: string }>();
  const router = useRouter();
  const code = Array.isArray(params.orderCode) ? params.orderCode[0] : params.orderCode;
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [session, setSession] = useState<LoginResponse | null>(null);
  const [error, setError] = useState("");
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [, setSuccess] = useState("");
  const [designCompletionNotice, setDesignCompletionNotice] = useState<string | null>(null);
  const [designBusyItemId, setDesignBusyItemId] = useState<string | null>(null);
  const [loadOperationId, setLoadOperationId] = useState<string | null>(null);
  const [loadSizes, setLoadSizes] = useState<Record<string, string>>({});
  const [openActionsItemId, setOpenActionsItemId] = useState<string | null>(null);
  const [actionMenuPlacement, setActionMenuPlacement] = useState<"above" | "below">("below");
  const [cutDialogItem, setCutDialogItem] = useState<CustomerOrderItem | null>(null);
  const [cutOperationType, setCutOperationType] = useState<"CORTE" | "PROCESO">("CORTE");
  const [cutSizes, setCutSizes] = useState<Record<string, string>>({});
  const [cutFabric, setCutFabric] = useState("");
  const [cutFabricColor, setCutFabricColor] = useState("");
  const [cutObservations, setCutObservations] = useState("");
  const [cutFabrics, setCutFabrics] = useState<FabricMaster[]>([]);
  const [complementaryCutFabrics, setComplementaryCutFabrics] = useState<CutFabricLine[]>([]);
  const [hasEmbroidery, setHasEmbroidery] = useState(false);
  const [embroideryLocation, setEmbroideryLocation] = useState("");
  const [hasPrinting, setHasPrinting] = useState(false);
  const [printingLocation, setPrintingLocation] = useState("");
  const [hasAtraque, setHasAtraque] = useState(false);
  const [cutTrims, setCutTrims] = useState({
    morley: { enabled: false, color: "", clarification: "" },
    rib: { enabled: false, color: "", clarification: "" },
    cuello: { enabled: false, color: "", clarification: "" },
    puño: { enabled: false, color: "", clarification: "" },
  });
  const [workModification, setWorkModification] = useState("");
  const actionMenuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openActionsItemId) return;

    function closeOnOutsideInteraction(event: PointerEvent | KeyboardEvent) {
      if (event instanceof KeyboardEvent) {
        if (event.key === "Escape") setOpenActionsItemId(null);
        return;
      }
      const target = event.target;
      if (target instanceof Node && !actionMenuContainerRef.current?.contains(target)) {
        setOpenActionsItemId(null);
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideInteraction);
    document.addEventListener("keydown", closeOnOutsideInteraction);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideInteraction);
      document.removeEventListener("keydown", closeOnOutsideInteraction);
    };
  }, [openActionsItemId]);

  useEffect(() => {
    const current = getStoredSession();
    if (!current || !code) return;
    setSession(current);
    void getCustomerOrder(current.accessToken, decodeURIComponent(code))
      .then((nextOrder) => { setOrder(nextOrder); setError(""); setItemErrors({}); })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudo cargar el pedido."));
    void listMasters<FabricMaster>("fabrics", current.accessToken, "", 1, 100)
      .then((result) => setCutFabrics(result.items))
      .catch(() => setCutFabrics([]));
  }, [code]);

  const total = useMemo(() => order?.items.reduce((sum, item) => sum + item.requestedQuantity, 0) ?? 0, [order]);
  const completed = useMemo(() => order?.items.reduce((sum, item) => sum + item.completedQuantity, 0) ?? 0, [order]);
  const percentage = total ? Math.round((completed / total) * 100) : 0;
  const canOperateDesign = session?.user.role === 'ADMIN' || session?.user.isDesign;
  const canGenerateOperations = session?.user.role === 'ADMIN' || session?.user.isProduction;
  const isDesignView = session?.user.isDesign === true;
  const showApprovalStatus = isDesignView || session?.user.isProduction === true || session?.user.role === 'ADMIN';
  const isExpeditionUser = session?.user.isExpedition === true;

  function operationSector(operation: CustomerOrderOperation): string {
    return customerOperationStageLabel(operation);
  }

  function operationState(operation: CustomerOrderOperation): string {
    if (operation.operationType === 'CORTE') {
      if (!operation.tizadaAt) return 'Tizada pendiente';
      const currentStage = currentCustomerOperationStage(operation);
      if (currentStage !== 'CORTE') return `Lista para ${customerOperationStageLabel(operation)}`;
      if (operation.status !== 'LISTO') return 'Pendiente de corte';
    }
    if (operation.operationType === 'PREPARACION') {
      if (operation.status === 'LISTO') return 'Preparado';
      if (operation.status === 'PARCIAL') return 'Parcial';
      return 'En preparación';
    }
    if (operation.status === 'LISTO') return 'Lista';
    if (operation.status === 'PARCIAL') return 'Parcial';
    return 'Pendiente';
  }

  function itemSector(item: CustomerOrderItem, operation: CustomerOrderOperation | undefined): string {
    if (showApprovalStatus && item.designStatus !== 'EN_EXPEDICION' && item.designStatus !== 'FUERA_DE_DISENO') return 'Diseño';
    if (isDesignView && item.designStatus === 'EN_EXPEDICION') return 'Expedición';
    return operation ? operationSector(operation) : 'Diseño';
  }

  function remainsInDesign(item: CustomerOrderItem): boolean {
    return item.designStatus !== 'FUERA_DE_DISENO' && item.designStatus !== 'EN_EXPEDICION';
  }

  function applyDesignRefresh(nextOrder: CustomerOrder, message: string): void {
    if (isDesignView && !nextOrder.items.some(remainsInDesign)) {
      setOrder(nextOrder);
      setSuccess('');
      setDesignCompletionNotice(`El pedido ${nextOrder.internalCode} ya no tiene tareas pendientes para Diseño y saldrá de tu listado.`);
      return;
    }
    setOrder(nextOrder);
    setError('');
    setSuccess(message);
  }

  function toggleActionMenu(event: MouseEvent<HTMLButtonElement>, itemId: string) {
    if (openActionsItemId === itemId) {
      setOpenActionsItemId(null);
      return;
    }

    const buttonRect = event.currentTarget.getBoundingClientRect();
    const estimatedMenuHeight = 220;
    const gap = 8;
    const spaceBelow = window.innerHeight - buttonRect.bottom;
    const spaceAbove = buttonRect.top;
    const opensBelow = spaceBelow >= estimatedMenuHeight + gap || spaceBelow >= spaceAbove;
    setActionMenuPlacement(opensBelow ? "below" : "above");
    setOpenActionsItemId(itemId);
  }

  function logout() {
    window.localStorage.removeItem("proma-session");
    window.location.assign("/");
  }

   async function approveItem(item: CustomerOrderItem, approvalType: 'PRODUCTO' | 'BORDADO' | 'ESTAMPADO') {
    if (!session) return;
    setDesignBusyItemId(item.id);
    try {
      const label = approvalType === 'PRODUCTO' ? 'Producto' : approvalType === 'BORDADO' ? 'Bordado' : 'Estampado';
      applyDesignRefresh(await approveCustomerOrderItem(session.accessToken, item.id, approvalType), label + " de " + item.article.code + " aprobado.");
    } catch (reason: unknown) {
      setSuccess('');
      setError('');
      setItemErrors((current) => ({ ...current, [item.id]: `No se pudo aprobar ${item.article.code}: ${reason instanceof Error ? reason.message : 'error desconocido'}` }));
    } finally {
      setDesignBusyItemId(null);
    }
  }
  async function markCutTizada(operation: CustomerOrderOperation, item: CustomerOrderItem) {
    if (!session) return;
    setDesignBusyItemId(item.id);
    try {
      await markOperationTizada(session.accessToken, operation.id);
      const refreshedOrder = await getCustomerOrder(session.accessToken, decodeURIComponent(code));
      applyDesignRefresh(refreshedOrder, `${operation.internalCode}: tizada marcada. La orden pasó a Corte.`);
    } catch (reason: unknown) {
      setSuccess('');
      setError(reason instanceof Error ? reason.message : 'No se pudo marcar la tizada.');
    } finally {
      setDesignBusyItemId(null);
    }
  }

  async function generateOperation(item: CustomerOrderItem, operationType: 'CORTE' | 'PROCESO' | 'PREPARACION', requestedQuantityOverride?: number, noteOverride?: string, detailsOverride?: Record<string, unknown>) {
    if ((operationType === 'CORTE' || operationType === 'PROCESO') && requestedQuantityOverride === undefined) { openCutDialog(item); return; }
    if (!session) return;
    setDesignBusyItemId(item.id);
    try {
      const operation = await createCustomerOrderOperation(session.accessToken, item.id, operationType, requestedQuantityOverride ?? item.requestedQuantity, noteOverride, detailsOverride);
      if (operationType === 'CORTE' && !session.user.isProduction) {
        const workbook = await downloadCustomerOrderCuttingSheet(session.accessToken, operation.id);
        const url = URL.createObjectURL(workbook);
        const link = document.createElement('a');
        link.href = url;
        link.download = `orden-corte-${operation.internalCode}.xlsx`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }
      const refreshedOrder = await getCustomerOrder(session.accessToken, decodeURIComponent(code));
      const refreshedItem = refreshedOrder.items.find((entry) => entry.id === item.id);
      if (!refreshedItem?.operations.some((entry) => entry.id === operation.id)) {
        throw new Error('La orden se creó pero la pantalla no pudo actualizar el estado del artículo.');
      }
      applyDesignRefresh(refreshedOrder, '');
      const operationLabel = operationType === 'PREPARACION' ? 'orden de preparación enviada a Expedición' : operationType === 'CORTE' ? 'orden de corte generada' : 'orden de trabajo generada';
      setSuccess(`${item.article.code}: ${operationLabel} (${operation.internalCode}).`);
    } catch (reason: unknown) { setSuccess(''); setError(reason instanceof Error ? reason.message : 'No se pudo generar la orden.'); }
    finally { setDesignBusyItemId(null); }
  }

  function setCutSize(label: string, raw: string) {
    const parsed = raw === "" ? 0 : Number(raw);
    const next = Math.max(0, Number.isFinite(parsed) ? Math.trunc(parsed) : 0);
    setCutSizes((current) => ({ ...current, [label]: raw === "" ? "" : String(next) }));
  }

  function adjustCutSize(label: string, delta: number) {
    setCutSizes((current) => ({ ...current, [label]: String(Math.max(0, Number(current[label] || 0) + delta)) }));
  }

  function setCutTrim(name: keyof typeof cutTrims, field: "enabled" | "color" | "clarification", value: boolean | string) {
    setCutTrims((current) => ({ ...current, [name]: { ...current[name], [field]: value } }));
  }

  function addComplementaryCutFabric() {
    setComplementaryCutFabrics((current) => [...current, { id: crypto.randomUUID(), fabricId: "", color: "", usage: "" }]);
  }

  function setComplementaryCutFabric(id: string, field: "fabricId" | "color" | "usage", value: string) {
    setComplementaryCutFabrics((current) => current.map((line) => line.id === id ? { ...line, [field]: value, ...(field === "fabricId" ? { color: "" } : {}) } : line));
  }

  function removeComplementaryCutFabric(id: string) {
    setComplementaryCutFabrics((current) => current.filter((line) => line.id !== id));
  }

  function fabricLabel(fabric: FabricMaster): string {
    return fabric.name;
  }

  function fabricColors(fabricId: string): { id: string; name: string }[] {
    const fabric = cutFabrics.find((entry) => entry.id === fabricId);
    if (!fabric) return [];
    return fabric.colors?.length ? fabric.colors : fabric.color ? [{ id: `${fabric.id}-legacy-color`, name: fabric.color }] : [];
  }

  function openCutDialog(item: CustomerOrderItem, operationType: "CORTE" | "PROCESO" = "CORTE") {
    setCutOperationType(operationType);
    setCutDialogItem(item);
    setCutFabric(""); setCutFabricColor(""); setCutObservations(""); setComplementaryCutFabrics([]); setHasEmbroidery(false); setEmbroideryLocation(""); setHasPrinting(false); setPrintingLocation(""); setHasAtraque(false); setWorkModification(""); setCutTrims({ morley: { enabled: false, color: "", clarification: "" }, rib: { enabled: false, color: "", clarification: "" }, cuello: { enabled: false, color: "", clarification: "" }, puño: { enabled: false, color: "", clarification: "" } });
    setCutSizes(Object.fromEntries(getSavedSizeEntries(item).map(({ label, quantity }) => [label, String(quantity)])));
    setError(""); setSuccess("");
  }

  async function confirmCutOperation() {
    if (!cutDialogItem || !session) return;
    const requestedQuantity = Object.values(cutSizes).reduce((sum, value) => sum + (Number(value) || 0), 0);
    if (cutOperationType === "PROCESO" && !workModification.trim()) { setError("Ingresá la modificación a realizar."); return; }
    if (cutOperationType === "CORTE" && !cutFabric) { setError("Seleccioná la tela principal."); return; }
    if (cutOperationType === "CORTE" && fabricColors(cutFabric).length > 0 && !cutFabricColor) { setError("Seleccioná el color de la tela principal."); return; }
    if (cutOperationType === "CORTE" && complementaryCutFabrics.some((line) => line.fabricId && fabricColors(line.fabricId).length > 0 && !line.color)) { setError("Seleccioná el color de cada tela complementaria."); return; }
    if (requestedQuantity <= 0) { setError("Ingresá al menos una cantidad por talle."); return; }
    const note = cutOperationType === "PROCESO" ? workModification.trim() || undefined : cutObservations.trim() || undefined;
    const details = cutOperationType === "PROCESO"
      ? { modification: workModification.trim(), sizes: cutSizes, embroidery: hasEmbroidery ? { enabled: true, location: embroideryLocation.trim() || null } : { enabled: false, location: null }, printing: hasPrinting ? { enabled: true, location: printingLocation.trim() || null } : { enabled: false, location: null }, atraque: hasAtraque }
      : buildCutDetails({
        fabricId: cutFabric,
        fabricColor: cutFabricColor,
        complementaryFabrics: complementaryCutFabrics,
        sizes: cutSizes,
        trims: cutTrims,
        embroidery: { enabled: hasEmbroidery, location: embroideryLocation },
        printing: { enabled: hasPrinting, location: printingLocation },
      });
    const item = cutDialogItem;
    setCutDialogItem(null);
    await generateOperation(item, cutOperationType, requestedQuantity, note, details);
  }

  function openLoadDialog(item: CustomerOrderItem, operation: CustomerOrderOperation) {
    if (loadOperationId === operation.id) {
      setLoadOperationId(null);
      setLoadSizes({});
      return;
    }
    setLoadOperationId(operation.id);
    const remainingSizes = getRemainingSizeEntries(item, operation);
    setLoadSizes(Object.fromEntries(remainingSizes.map(({ label, quantity }) => [label, String(quantity)])));
    setError("");
    setSuccess("");
  }

  function adjustLoadSize(label: string, maximum: number, delta: number): void {
    setLoadSizes((current) => {
      const currentQuantity = Number(current[label]) || 0;
      const nextQuantity = Math.min(maximum, Math.max(0, currentQuantity + delta));
      return { ...current, [label]: String(nextQuantity) };
    });
  }

  async function registerPreparedQuantity(operationId: string, item: CustomerOrderItem) {
    if (!session) return;
    const sizes = Object.entries(loadSizes).map(([label, value]) => ({ label, quantity: Number(value) || 0 })).filter((size) => size.quantity > 0);
    if (!sizes.length) { setError('Ingresá al menos una cantidad por talle.'); return; }
    setDesignBusyItemId(item.id);
    try {
      await registerOperationLoad(session.accessToken, operationId, { sizes });
      setLoadOperationId(null);
      setLoadSizes({});
      setOrder(await getCustomerOrder(session.accessToken, decodeURIComponent(code)));
      setError('');
      setSuccess(`${item.article.code}: preparación registrada y estado actualizado.`);
    } catch (reason: unknown) {
      setSuccess('');
      setError(reason instanceof Error ? reason.message : 'No se pudo registrar la preparación.');
    } finally { setDesignBusyItemId(null); }
  }

  if (!order) {
    return <main className={styles.page}><AppTopBar activeSection="orders" userFullName={session?.user.fullName} userEmail={session?.user.email} onLogout={logout} isDesignUser={session?.user.isDesign} isExpeditionUser={session?.user.isExpedition} isProductionUser={session?.user.isProduction} /><p className={styles.error}>{error || "Cargando pedido..."}</p></main>;
  }

  return (
    <main className={styles.page}>
      <AppTopBar activeSection="orders" userFullName={session?.user.fullName} userEmail={session?.user.email} onLogout={logout} isDesignUser={session?.user.isDesign} isExpeditionUser={session?.user.isExpedition} />
      <div className={styles.detailShell}>
        <Link className={styles.backLink} href="/pedidos">← Volver a pedidos</Link>
        <header className={styles.detailHeader}>
          <div><h1>{order.internalCode}</h1><p>{order.client.businessName}</p><p className={styles.heroSummary}>{order.items.length} productos <i>/</i> {total.toLocaleString("es-AR")} unidades solicitadas</p></div>
          <div className={styles.detailHeaderActions}><div className={styles.detailProgress}><span>Avance del pedido</span><div className={styles.detailProgressValue}><strong>{percentage}%</strong><div className={styles.progressTrack}><span style={{ width: `${percentage}%` }} /></div></div></div></div>
        </header>
        <section className={styles.infoGrid}><div><span>Fecha de alta</span><strong>{formatDate(order.createdAt)}</strong></div><div><span>Finalización estimada</span><strong>{formatDate(order.probableDispatchAt)}</strong></div><div><span>Días transcurridos</span><strong>{daysSince(order.createdAt)} días</strong></div></section>
        <section className={styles.detailPanel}>
          {error ? <p className={styles.error} role="alert">{error}</p> : null}
          <div className={styles.detailPanelHeader}><div><h2>Composición del pedido</h2><p>{total.toLocaleString("es-AR")} unidades · {order.items.length} artículos</p></div></div>
          <div className={styles.compositionProducts}>
            {order.items.map((item) => {
              const meta = parseItemMeta(item.notes);
              const sizes = getSavedSizeEntries(item);
              const preparationOperation = item.operations.find((operation) => operation.operationType === 'PREPARACION' && operation.status !== 'CANCELADO');
              const completedProductionOperation = item.operations.find((operation) => (operation.operationType === 'CORTE' || operation.operationType === 'PROCESO') && operation.status === 'LISTO');
              const loadableOperation = preparationOperation ?? completedProductionOperation;
              const itemBlockedForExpedition = isExpeditionUser && !loadableOperation;
              const itemOutsideDesign = isDesignView && (item.designStatus === 'EN_EXPEDICION' || item.designStatus === 'FUERA_DE_DISENO');
              const activeOperation = item.operations.find((operation) => operation.status !== 'CANCELADO');
              const approvalInput = {
                designStatus: item.designStatus,
                embroideryApprovalStatus: item.embroideryApprovalStatus,
                printingApprovalStatus: item.printingApprovalStatus,
                operations: item.operations.filter((operation) => operation.status !== 'CANCELADO'),
              };
              const approvalActions = isDesignView ? getCustomerOrderApprovalActions(approvalInput) : [];
              const approvalDisplay = getCustomerOrderItemStatus(approvalInput, activeOperation ? { operationType: activeOperation.operationType, status: activeOperation.status } : undefined);
              const approvalMessages = showApprovalStatus ? approvalDisplay.decorationMessages : [];
              const itemError = itemErrors[item.id];
              return <article className={`${styles.compositionProduct} ${openActionsItemId === item.id ? styles.compositionProductMenuOpen : ""} ${itemBlockedForExpedition ? styles.expeditionBlocked : styles.expeditionAvailable} ${itemOutsideDesign ? styles.designOutside : ''}`} key={item.id}>
                <div className={styles.compositionProductHeader}>
                  <div><span>Número de artículo</span><strong>{item.article.code}</strong></div>
                  <div><span>Descripción</span><strong>{item.article.name}</strong></div>
                  <div><span>Color</span><strong>{meta.color || "—"}</strong></div>
                  <div className={styles.compositionProductActions}>
                    <div className={`${styles.articleStageStatus} ${activeOperation ? styles.articleStageActive : styles.articleStagePending}`}><span>{itemSector(item, activeOperation)}</span><strong className={approvalDisplay.articleApproved ? styles.approvalApproved : styles.approvalPending}>{approvalDisplay.articleStatus}</strong>{approvalMessages.map((message) => <small className={message.approved ? styles.approvalApprovedMessage : styles.approvalPendingMessage} key={message.text}>{message.text}</small>)}{itemError ? <small className={styles.approvalPendingMessage}>{itemError}</small> : null}</div>
                    {approvalActions.length > 0 ? <div ref={openActionsItemId === item.id ? actionMenuContainerRef : undefined} className={styles.actionMenuWrap}><button type="button" className={styles.actionButton} disabled={designBusyItemId === item.id} onClick={(event) => toggleActionMenu(event, item.id)} aria-haspopup="menu" aria-expanded={openActionsItemId === item.id}>Aprobaciones</button>{openActionsItemId === item.id ? <div className={`${styles.actionMenu} ${actionMenuPlacement === "above" ? styles.actionMenuAbove : styles.actionMenuBelow}`} role="menu"><strong>Aprobaciones de Diseño</strong>{approvalActions.map((approvalAction) => <button type="button" role="menuitem" key={approvalAction} onClick={() => { setOpenActionsItemId(null); void approveItem(item, approvalAction); }}>{approvalActionLabels[approvalAction]}</button>)}</div> : null}</div> : null}
                    {canGenerateOperations && !isExpeditionUser && remainsInDesign(item) && item.operations.length === 0 ? <div ref={openActionsItemId === item.id ? actionMenuContainerRef : undefined} className={styles.actionMenuWrap}><button type="button" className={styles.actionButton} disabled={designBusyItemId === item.id} onClick={(event) => toggleActionMenu(event, item.id)} aria-haspopup="menu" aria-expanded={openActionsItemId === item.id}>Acciones</button>{openActionsItemId === item.id ? <div className={`${styles.actionMenu} ${actionMenuPlacement === "above" ? styles.actionMenuAbove : styles.actionMenuBelow}`} role="menu"><strong>Acciones de Producción</strong><button type="button" role="menuitem" onClick={() => { openCutDialog(item, "CORTE"); setOpenActionsItemId(null); }}>Generar orden de corte</button><button type="button" role="menuitem" onClick={() => { openCutDialog(item, "PROCESO"); setOpenActionsItemId(null); }}>Generar orden de trabajo</button><button type="button" role="menuitem" onClick={() => { void generateOperation(item, 'PREPARACION'); setOpenActionsItemId(null); }}>Enviar a Expedición · orden de preparación</button></div> : null}</div> : null}
                  </div>
                </div>

                <div className={styles.confirmSizeGrid}>
                  {sizes.length ? sizes.map(({ label, quantity }) => <span key={label}><small>{label}</small><b>{quantity}</b></span>) : <span className={styles.sizeDataMissing}>Talles no informados</span>}
                  <span className={styles.confirmTotal}><small>Total</small><b>{item.requestedQuantity}</b></span>
                </div>
                {item.operations.length > 0 ? <div className={styles.itemOperations}>
                  <span className={styles.itemOperationsTitle}>Órdenes del artículo</span>
                  <div className={styles.operationTable}>
                    <div className={styles.operationTableHead}><span>Número de orden</span><span>Sector</span><span>Estado</span><span aria-hidden="true"></span></div>
                    {item.operations.filter((operation) => operation.status !== 'CANCELADO').map((operation) => {
                      const remainingSizes = getRemainingSizeEntries(item, operation);
                      const missingSizes = remainingSizes.filter((size) => size.quantity > 0);
                      const isCutWaitingForTizada = canOperateDesign && operation.operationType === 'CORTE' && !operation.tizadaAt;
                      const canMarkTizada = isCutWaitingForTizada && approvalActions.length === 0;
                      const canLoad = isExpeditionUser && operation.operationType === 'PREPARACION' && operation.status !== 'LISTO';
                      const hasPartialLoad = operation.completedQuantity > 0 && missingSizes.length > 0;
                      const showOperationLoadButton = canLoad && !hasPartialLoad;
                      const isLoadEditorOpen = loadOperationId === operation.id;
                      return <div className={styles.operationGroup} key={operation.id}>
                        <div className={styles.operationTableRow}><Link className={styles.operationCodeLink} href={`/pedidos/orden/${encodeURIComponent(operation.id)}`}>{operation.internalCode}</Link><span>{operationSector(operation)}</span><span>{operationState(operation)}</span>{isCutWaitingForTizada ? <button type="button" className={styles.operationActionButton} disabled={!canMarkTizada || designBusyItemId === item.id} title={canMarkTizada ? "Marcar tizada completa y enviar al sector Corte" : "Faltan aprobaciones de Diseño"} onClick={() => void markCutTizada(operation, item)}>Completar tizada · Enviar a Corte</button> : showOperationLoadButton ? <button type="button" className={`${styles.loadIconButton} ${isLoadEditorOpen ? styles.loadIconButtonOpen : ""}`} aria-label={`Cargar prendas preparadas de ${operation.internalCode}`} disabled={designBusyItemId === item.id} onClick={() => openLoadDialog(item, operation)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14"/></svg></button> : <span aria-hidden="true" />}</div>
                        {operation.operationType === 'CORTE' || operation.operationType === 'PROCESO' ? <div className={styles.designCutQuantities}><strong>{operation.operationType === 'CORTE' ? 'Cantidades del corte' : 'Cantidades de la orden'}</strong><div>{getOperationSizeEntries(operation, sizes).map(({ label, quantity }) => <span key={label}><small>{label}</small><b>{quantity}</b></span>)}<span className={styles.designCutTotal}><small>Total orden</small><b>{operation.requestedQuantity}</b></span></div></div> : null}
                        {!isDesignView && (operation.loads ?? []).map((load) => <div className={styles.loadRecord} key={load.id}><div className={styles.loadMeta}><strong>{loadSectorLabel(load.sectorCode)}</strong><time>{formatDate(load.loadedAt)}</time></div><div className={styles.loadSizeGrid}>{sizes.map(({ label }) => { const quantity = (load.sizes ?? []).find((size) => size.sizeLabel === label)?.quantity ?? 0; return <span key={label}><small>{label}</small><b>{quantity || "—"}</b></span>; })}</div><div className={styles.loadTotal}><small>Total</small><b>{load.quantity}</b></div><span aria-hidden="true" /></div>)}
                        {!isDesignView && missingSizes.length > 0 && operation.completedQuantity > 0 ? <div className={styles.missingRecord}><strong>Faltante</strong><div className={styles.loadSizeGrid}>{sizes.map((size) => { const missing = remainingSizes.find((entry) => entry.label === size.label)?.quantity ?? 0; return <span key={size.label}><small>{size.label}</small><b>{missing || "—"}</b></span>; })}</div><div className={styles.loadTotal}><small>Total</small><b>{missingSizes.reduce((sum, size) => sum + size.quantity, 0)}</b></div>{canLoad ? <button type="button" className={isLoadEditorOpen ? styles.loadIconButton + " " + styles.loadIconButtonOpen : styles.loadIconButton} aria-label={"Cargar faltantes de " + operation.internalCode} aria-expanded={isLoadEditorOpen} disabled={designBusyItemId === item.id} onClick={() => openLoadDialog(item, operation)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14"/></svg></button> : <span aria-hidden="true" />}</div> : null}
                        {!isDesignView && loadOperationId === operation.id ? <div className={styles.loadEditor}><div><strong>Cargar preparación</strong><span>Ingresá las cantidades por talle</span></div><div className={styles.loadEditorSizes}>{getSavedSizeEntries(item).map(({ label }) => { const remaining = remainingSizes.find((size) => size.label === label)?.quantity ?? 0; return <label className={remaining <= 0 ? styles.loadSizeDisabled : undefined} key={label}><span>{label}</span><div className={styles.loadSizeControl}><input inputMode="numeric" min="0" max={remaining || undefined} disabled={remaining <= 0} value={loadSizes[label] ?? "0"} onChange={(event) => { const raw = event.target.value; const parsed = Number(raw); const next = raw === "" ? "" : String(Math.min(Math.max(0, Number.isFinite(parsed) ? Math.trunc(parsed) : 0), remaining)); setLoadSizes({ ...loadSizes, [label]: next }); }} /><div className={styles.loadSizeButtons}><button type="button" aria-label={"Aumentar " + label} disabled={remaining <= 0 || (Number(loadSizes[label]) || 0) >= remaining} onClick={() => adjustLoadSize(label, remaining, 1)}>+</button><button type="button" aria-label={"Disminuir " + label} disabled={remaining <= 0 || (Number(loadSizes[label]) || 0) <= 0} onClick={() => adjustLoadSize(label, remaining, -1)}>−</button></div></div></label>; })}</div><div className={styles.loadEditorActions}><button type="button" className={styles.secondaryAction} onClick={() => setLoadOperationId(null)}>Cancelar</button><button type="button" className={styles.primaryAction} onClick={() => void registerPreparedQuantity(operation.id, item)} disabled={designBusyItemId === item.id}>Registrar carga</button></div></div> : null}
                      </div>;
                    })}
                  </div>
                </div> : null}
              </article>;
            })}
          </div>
          <footer className={styles.cutsFooter}>{order.items.length} artículos visibles <span>{total.toLocaleString("es-AR")} u</span></footer>
        </section>
        {order.notes ? <section className={styles.notesPanel}><span>Notas</span><p>{order.notes}</p></section> : null}
      </div>
      {designCompletionNotice ? <div className={styles.modalBackdrop} role="presentation"><section className={styles.designCompletionModal} role="dialog" aria-modal="true" aria-labelledby="design-completion-title"><h2 id="design-completion-title">Tareas de Diseño completas</h2><p>{designCompletionNotice}</p><button type="button" className={styles.primaryAction} onClick={() => router.push('/pedidos')}>Volver a pedidos</button></section></div> : null}
      {cutDialogItem ? (
        <div className={styles.modalBackdrop} role="presentation" onMouseDown={() => setCutDialogItem(null)}>
          <section className={styles.cutModal} role="dialog" aria-modal="true" aria-labelledby="cut-modal-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h2 id="cut-modal-title">{cutOperationType === "CORTE" ? "Nueva orden de corte" : "Nueva orden de trabajo"}</h2>
              </div>
              <button type="button" className={styles.modalClose} onClick={() => setCutDialogItem(null)} aria-label="Cerrar">×</button>
            </div>
            {cutOperationType === "CORTE" ? (
              <>
                <div className={styles.cutMetaGrid}>
                  <div><span>Pedido</span><strong>{order?.internalCode ?? "Sin pedido"}</strong></div>
                  <div><span>Cliente</span><strong>{order?.client.businessName ?? "Sin cliente"}</strong></div>
                  <div><span>Artículo</span><strong>{cutDialogItem.article.code}</strong></div>
                  <div><span>Descripción</span><strong>{cutDialogItem.article.name}</strong></div>
                  <div><span>Color</span><strong>{parseItemMeta(cutDialogItem.notes).color ?? "Sin definir"}</strong></div>
                </div>
                <div className={styles.cutModalBody}>
                  <div className={styles.loadEditorSizes}>
                    {getSavedSizeEntries(cutDialogItem).map(({ label, quantity }) => {
                      const current = Number(cutSizes[label]) || 0;
                      const disabled = quantity <= 0;
                      return <label className={disabled ? styles.loadSizeDisabled : undefined} key={label}>
                        <span>{label}</span>
                        <div className={styles.loadSizeControl}>
                          <input inputMode="numeric" min="0" disabled={disabled} value={cutSizes[label] ?? "0"} onChange={(event) => setCutSize(label, event.target.value.replace(/[^0-9]/g, ""))} />
                          <div className={styles.loadSizeButtons}>
                            <button type="button" disabled={disabled} onClick={() => adjustCutSize(label, 1)} aria-label={`Aumentar talle ${label}`}>+</button>
                            <button type="button" disabled={disabled || current <= 0} onClick={() => adjustCutSize(label, -1)} aria-label={`Disminuir talle ${label}`}>−</button>
                          </div>
                        </div>
                      </label>;
                    })}
                    <strong className={styles.cutTotal}><small>Total de productos</small><b>{Object.values(cutSizes).reduce((sum, value) => sum + (Number(value) || 0), 0)}</b></strong>
                  </div>
                  <div className={styles.cutConfigurationGrid}>
                    <section className={styles.cutSection}>
                      <label className={styles.cutField}>
                        <span>Tela principal</span>
                        <select className={styles.cutFieldControl} value={cutFabric} onChange={(event) => { setCutFabric(event.target.value); setCutFabricColor(""); }}>
                          <option value="">Seleccioná la tela principal</option>
                          {cutFabrics.map((fabric) => <option key={fabric.id} value={fabric.id}>{fabricLabel(fabric)}</option>)}
                        </select>
                        {cutFabric ? <select className={styles.cutFieldControl} aria-label="Color de la tela principal" value={cutFabricColor} onChange={(event) => setCutFabricColor(event.target.value)}>
                          <option value="">Seleccioná el color</option>
                          {fabricColors(cutFabric).map((color) => <option key={color.id} value={color.name}>{color.name}</option>)}
                        </select> : null}
                      </label>
                      <button type="button" className={styles.cutAddFabric} onClick={addComplementaryCutFabric}>+ Telas complementarias</button>
                      {complementaryCutFabrics.map((line) => (
                        <div className={styles.cutComplementaryRow} key={line.id}>
                          <select className={styles.cutFieldControl} aria-label="Tela complementaria" value={line.fabricId} onChange={(event) => setComplementaryCutFabric(line.id, "fabricId", event.target.value)}>
                            <option value="">Seleccioná una tela complementaria</option>
                            {cutFabrics.map((fabric) => <option key={fabric.id} value={fabric.id}>{fabricLabel(fabric)}</option>)}
                          </select>
                          <select className={styles.cutFieldControl} aria-label="Color de tela complementaria" value={line.color} disabled={!line.fabricId} onChange={(event) => setComplementaryCutFabric(line.id, "color", event.target.value)}>
                            <option value="">Seleccioná el color</option>
                            {fabricColors(line.fabricId).map((color) => <option key={color.id} value={color.name}>{color.name}</option>)}
                          </select>
                          <input className={styles.cutFieldControl} aria-label="Uso de tela complementaria" value={line.usage} onChange={(event) => setComplementaryCutFabric(line.id, "usage", event.target.value)} placeholder="Dónde se utiliza" />
                          <button type="button" className={styles.cutRemoveFabric} onClick={() => removeComplementaryCutFabric(line.id)} aria-label="Quitar tela complementaria">×</button>
                        </div>
                      ))}
                    </section>
                    <section className={styles.cutOptionsPanel}>
                      {([['morley', 'Morley'], ['rib', 'Rib']] as const).map(([name, label]) => (
                        <div className={`${styles.cutOptionCard} ${cutTrims[name].enabled ? styles.cutOptionCardActive : ""}`} key={name}>
                          <label className={styles.cutOptionToggle}><input type="checkbox" checked={cutTrims[name].enabled} onChange={(event) => setCutTrim(name, "enabled", event.target.checked)} /><span className={styles.cutOptionIndicator} aria-hidden="true" /><strong>{label}</strong></label>
                          <input className={styles.cutOptionInlineInput} aria-label={`Color ${label}`} disabled={!cutTrims[name].enabled} value={cutTrims[name].color} onChange={(event) => setCutTrim(name, "color", event.target.value)} placeholder="Color" />
                          <input className={styles.cutOptionInlineInput} aria-label={`Aclaración ${label}`} disabled={!cutTrims[name].enabled} value={cutTrims[name].clarification} onChange={(event) => setCutTrim(name, "clarification", event.target.value)} placeholder="Aclaración" />
                        </div>
                      ))}
                      <div className={`${styles.cutOptionCard} ${cutTrims.cuello.enabled ? styles.cutOptionCardActive : ""}`}>
                        <label className={styles.cutOptionToggle}><input type="checkbox" checked={cutTrims.cuello.enabled} onChange={(event) => { const enabled = event.target.checked; setCutTrim("cuello", "enabled", enabled); setCutTrim("puño", "enabled", enabled); }} /><span className={styles.cutOptionIndicator} aria-hidden="true" /><strong>Cuello y puño</strong></label>
                        <input className={styles.cutOptionInlineInput} aria-label="Color de cuello y puño" disabled={!cutTrims.cuello.enabled} value={cutTrims.cuello.color} onChange={(event) => { const color = event.target.value; setCutTrim("cuello", "color", color); setCutTrim("puño", "color", color); }} placeholder="Color" />
                        <input className={styles.cutOptionInlineInput} aria-label="Aclaración de cuello y puño" disabled={!cutTrims.cuello.enabled} value={cutTrims.cuello.clarification} onChange={(event) => { const clarification = event.target.value; setCutTrim("cuello", "clarification", clarification); setCutTrim("puño", "clarification", clarification); }} placeholder="Aclaración" />
                      </div>
                      {([['bordado', 'Bordado', hasEmbroidery, setHasEmbroidery], ['estampado', 'Estampado', hasPrinting, setHasPrinting]] as const).map(([name, label, enabled, setEnabled]) => (
                        <div className={`${styles.cutOptionCard} ${enabled ? styles.cutOptionCardActive : ""}`} key={name}>
                          <label className={styles.cutOptionToggle}><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /><span className={styles.cutOptionIndicator} aria-hidden="true" /><strong>{label}</strong></label>
                          <input className={styles.cutOptionInlineInput} aria-label={`Ubicación ${label}`} disabled={!enabled} value={label === "Bordado" ? embroideryLocation : printingLocation} onChange={(event) => (label === "Bordado" ? setEmbroideryLocation(event.target.value) : setPrintingLocation(event.target.value))} placeholder="Ubicación" />
                        </div>
                      ))}
                    </section>
                  </div>
                  <label className={styles.cutField}>
                    <span>Observaciones</span>
                    <textarea className={styles.cutObservations} value={cutObservations} onChange={(event) => setCutObservations(event.target.value)} placeholder="Observaciones de corte" />
                  </label>
                </div>
              </>
            ) : (
              <div className={styles.cutModalBody}>
                <label className={styles.cutField}><span>Modificación a realizar</span><textarea value={workModification} onChange={(event) => setWorkModification(event.target.value)} placeholder="Describí la modificación del producto" /></label>
                <div className={styles.loadEditorSizes}>
                  {getSavedSizeEntries(cutDialogItem).map(({ label }) => <label key={label}><span>{label}</span><div className={styles.loadSizeControl}><input inputMode="numeric" min="0" value={cutSizes[label] ?? ""} onChange={(event) => setCutSizes({ ...cutSizes, [label]: event.target.value.replace(/[^0-9]/g, "") })} /><div className={styles.loadSizeButtons}><button type="button" onClick={() => adjustCutSize(label, 1)}>+</button><button type="button" onClick={() => adjustCutSize(label, -1)}>−</button></div></div></label>)}
                  <strong className={styles.cutTotal}><small>Total</small><b>{Object.values(cutSizes).reduce((sum, value) => sum + (Number(value) || 0), 0)}</b></strong>
                </div>
                <label className={styles.cutCheck}><input type="checkbox" checked={hasEmbroidery} onChange={(event) => setHasEmbroidery(event.target.checked)} /><span>Lleva bordado</span></label>
                {hasEmbroidery ? <label className={styles.cutField}><span>Parte a bordar</span><input value={embroideryLocation} onChange={(event) => setEmbroideryLocation(event.target.value)} placeholder="Ej. pecho, manga" /></label> : null}
                <label className={styles.cutCheck}><input type="checkbox" checked={hasPrinting} onChange={(event) => setHasPrinting(event.target.checked)} /><span>Lleva estampado</span></label>
                {hasPrinting ? <label className={styles.cutField}><span>Parte a estampar</span><input value={printingLocation} onChange={(event) => setPrintingLocation(event.target.value)} placeholder="Ej. espalda, frente" /></label> : null}
                <label className={styles.cutCheck}><input type="checkbox" checked={hasAtraque} onChange={(event) => setHasAtraque(event.target.checked)} /><span>Lleva atraque</span></label>
              </div>
            )}
            <div className={styles.modalActions}><button type="button" className={styles.modalSecondaryButton} onClick={() => setCutDialogItem(null)}>Cancelar</button><button type="button" className={styles.primaryAction} onClick={() => void confirmCutOperation()}>Confirmar {cutOperationType === "CORTE" ? "orden de corte" : "orden de trabajo"}</button></div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
