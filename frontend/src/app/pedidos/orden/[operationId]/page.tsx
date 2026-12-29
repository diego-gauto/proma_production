"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AppTopBar } from "../../../../components/layout/AppTopBar/AppTopBar";
import { getCustomerOrderOperation } from "../../../../lib/api/customer-orders.api";
import { LoginResponse } from "../../../../lib/api/client";
import { getOperationSizeEntries, operationStatusLabel, operationTypeLabel } from "../../../../lib/orders/customer-order-operation-display";
import styles from "./OperationDetail.module.css";

function sessionFromStorage(): LoginResponse | null {
  const raw = window.localStorage.getItem("proma-session");
  if (!raw) return null;
  try { return JSON.parse(raw) as LoginResponse; } catch { return null; }
}
function formatDate(value: string): string { return new Date(value).toLocaleDateString("es-AR", { dateStyle: "short" }); }
type CustomerOrderOperationDetail = Awaited<ReturnType<typeof getCustomerOrderOperation>>;
function savedSizes(operation: CustomerOrderOperationDetail): Array<{ label: string; quantity: number }> {
  return operation.customerOrderItem.sizes?.slice().sort((a, b) => a.sortOrder - b.sortOrder).map((size) => ({ label: size.sizeLabel, quantity: size.quantity })) ?? [];
}

export default function CustomerOrderOperationDetailPage() {
  const params = useParams<{ operationId: string }>();
  const [session, setSession] = useState<LoginResponse | null>(null);
  const [operation, setOperation] = useState<Awaited<ReturnType<typeof getCustomerOrderOperation>> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const current = sessionFromStorage();
    if (!current) { setError("Ingresá al sistema para ver el detalle de la orden."); return; }
    setSession(current);
    void getCustomerOrderOperation(current.accessToken, decodeURIComponent(params.operationId ?? ""))
      .then(setOperation)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "No se pudo cargar el detalle de la orden."));
  }, [params.operationId]);

  const sizes = useMemo(() => operation ? getOperationSizeEntries(operation, savedSizes(operation)) : [], [operation]);
  const order = operation?.customerOrderItem.customerOrder;
  const item = operation?.customerOrderItem;
  const logout = () => { window.localStorage.removeItem("proma-session"); window.location.assign("/"); };

  if (!session || !operation || !order || !item) return <main className={styles.page}><AppTopBar activeSection="orders" userFullName={session?.user.fullName} userEmail={session?.user.email} onLogout={logout} isDesignUser={session?.user.isDesign} isExpeditionUser={session?.user.isExpedition} isProductionUser={session?.user.isProduction} /><div className={styles.shell}><p className={styles.error}>{error || "Cargando detalle de la orden…"}</p></div></main>;

  return <main className={styles.page}>
    <AppTopBar activeSection="orders" userFullName={session.user.fullName} userEmail={session.user.email} onLogout={logout} isDesignUser={session.user.isDesign} isExpeditionUser={session.user.isExpedition} isProductionUser={session.user.isProduction} />
    <div className={styles.shell}>
      <Link className={styles.backLink} href={"/pedidos/" + encodeURIComponent(order.internalCode)}>← Volver al pedido {order.internalCode}</Link>
      <header className={styles.header}><div><span className={styles.eyebrow}>{operationTypeLabel(operation.operationType)}</span><h1>{operation.internalCode}</h1><p>{item.article.code} · {item.article.name}</p></div><span className={styles.status}>{operationStatusLabel(operation)}</span></header>
      <section className={styles.metaGrid}><div><span>Pedido</span><strong>{order.internalCode}</strong></div><div><span>Cliente</span><strong>{order.client.businessName}</strong></div><div><span>Creada</span><strong>{formatDate(operation.createdAt)}</strong></div><div><span>Completado</span><strong>{operation.completedQuantity} / {operation.requestedQuantity} unidades</strong></div></section>
      <section className={styles.panel}><div className={styles.panelHeader}><div><h2>Cantidades de la orden</h2><p>Estas cantidades pertenecen a {operation.internalCode}, no al pedido original.</p></div><strong>{operation.requestedQuantity} u</strong></div><div className={styles.sizeGrid}>{sizes.map((size) => <div className={styles.sizeCell} key={size.label}><span>{size.label}</span><strong>{size.quantity}</strong></div>)}<div className={styles.totalCell}><span>Total orden</span><strong>{operation.requestedQuantity}</strong></div></div></section>
      {operation.note ? <section className={styles.panel}><h2>Observaciones</h2><p className={styles.note}>{operation.note}</p></section> : null}
    </div>
  </main>;
}
