"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppTopBar } from "../../components/layout/AppTopBar/AppTopBar";
import { isUnauthorizedError, LoginResponse } from "../../lib/api/client";
import { CustomerOrder, listCustomerOrders } from "../../lib/api/customer-orders.api";
import { groupCustomerOrderOperations, CustomerOrderOperationListItem, CustomerOrderOperationLists } from "../../lib/orders/customer-order-operation-list.helpers";
import styles from "./Ordenes.module.css";

type OperationType = keyof CustomerOrderOperationLists;
const sections: Array<{ type: OperationType; title: string; description: string; empty: string }> = [
  { type: "CORTE", title: "Órdenes de corte", description: "Cortes generados para los artículos de los pedidos.", empty: "No hay órdenes de corte activas." },
  { type: "PROCESO", title: "Órdenes de trabajo", description: "Trabajos especiales generados para continuar la producción.", empty: "No hay órdenes de trabajo activas." },
  { type: "PREPARACION", title: "Órdenes de preparación", description: "Prendas enviadas a Expedición para su preparación.", empty: "No hay órdenes de preparación activas." },
];

function getSession(): LoginResponse | null { if (typeof window === "undefined") return null; const raw = window.localStorage.getItem("proma-session"); if (!raw) return null; try { return JSON.parse(raw) as LoginResponse; } catch { return null; } }
function formatDate(value: string): string { return new Date(value).toLocaleDateString("es-AR", { dateStyle: "short" }); }
function statusLabel(status: CustomerOrderOperationListItem["status"]): string { return status === "PENDIENTE" ? "Pendiente" : status === "EN_EJECUCION" ? "En ejecución" : status === "PARCIAL" ? "Parcial" : "Lista"; }
function statusClass(status: CustomerOrderOperationListItem["status"]): string { return status === "LISTO" ? styles.statusReady : status === "PARCIAL" ? styles.statusPartial : status === "EN_EJECUCION" ? styles.statusRunning : styles.statusPending; }
function operationRow(operation: CustomerOrderOperationListItem) { const orderCode = operation.customerOrder.externalCode || operation.customerOrder.internalCode; return <tr key={operation.id}><td><Link className={styles.orderCode} href={`/pedidos/${encodeURIComponent(operation.customerOrder.internalCode)}`}>{operation.internalCode}</Link><small>{orderCode}</small></td><td>{operation.customerOrder.client.businessName}</td><td><strong>{operation.customerOrderItem.article.code}</strong><small>{operation.customerOrderItem.article.name}</small></td><td>{operation.requestedQuantity} u</td><td>{operation.completedQuantity} u</td><td>{formatDate(operation.createdAt)}</td><td><span className={`${styles.status} ${statusClass(operation.status)}`}>{statusLabel(operation.status)}</span></td></tr>; }
function OperationSection({ type, title, description, empty, operations }: typeof sections[number] & { operations: CustomerOrderOperationListItem[] }) { return <section className={styles.section} aria-labelledby={`orders-${type}`}><header className={styles.sectionHeader}><div><h2 id={`orders-${type}`}>{title}</h2><p>{description}</p></div><strong className={styles.sectionCount}>{operations.length}</strong></header>{operations.length ? <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Orden</th><th>Cliente</th><th>Artículo</th><th>Solicitado</th><th>Completado</th><th>Alta</th><th>Estado</th></tr></thead><tbody>{operations.map(operationRow)}</tbody></table></div> : <div className={styles.empty}>{empty}</div>}</section>; }

export default function OrdenesPage() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]); const [currentUser, setCurrentUser] = useState<LoginResponse["user"] | null>(null); const [search, setSearch] = useState(""); const [draftSearch, setDraftSearch] = useState(""); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => { const current = getSession(); if (!current) { setError("Ingresá al sistema para ver las órdenes."); setLoading(false); return; } setCurrentUser(current.user); setLoading(true); const view = current.user.isExpedition ? "expedition" : current.user.isDesign ? "design" : undefined; void listCustomerOrders(current.accessToken, search, "order", view, 1, 100).then((response) => { setOrders(response.items); setError(""); }).catch((reason: unknown) => setError(isUnauthorizedError(reason) ? "La sesión venció. Volvé a ingresar." : reason instanceof Error ? reason.message : "No se pudieron cargar las órdenes.")).finally(() => setLoading(false)); }, [search]);
  const grouped = useMemo(() => groupCustomerOrderOperations(orders), [orders]);
  function submitSearch(event: React.FormEvent<HTMLFormElement>) { event.preventDefault(); setSearch(draftSearch.trim()); }
  function logout() { window.localStorage.removeItem("proma-session"); window.location.assign("/"); }
  return <main className={styles.page}><AppTopBar activeSection="cuts" userFullName={currentUser?.fullName} userEmail={currentUser?.email} onLogout={logout} isDesignUser={currentUser?.isDesign} isExpeditionUser={currentUser?.isExpedition} isProductionUser={currentUser?.isProduction} /><div className={styles.shell}><header className={styles.header}><div><h1>Órdenes</h1><p>Órdenes generadas a partir de los pedidos de clientes</p></div><form className={styles.search} onSubmit={submitSearch}><input aria-label="Buscar órdenes" value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} placeholder="Buscar por pedido, cliente o artículo" /><button type="submit">Buscar</button></form></header>{search ? <div className={styles.activeSearch}>Búsqueda: <strong>{search}</strong><button type="button" onClick={() => { setDraftSearch(""); setSearch(""); }}>Limpiar</button></div> : null}{error ? <p className={styles.error} role="alert">{error}</p> : null}{loading ? <div className={styles.loading}>Cargando órdenes…</div> : <div className={styles.sections}>{sections.map((section) => <OperationSection key={section.type} {...section} operations={grouped[section.type]} />)}</div>}</div></main>;
}
