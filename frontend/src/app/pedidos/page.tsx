"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppTopBar } from "../../components/layout/AppTopBar/AppTopBar";
import { isUnauthorizedError, LoginResponse } from "../../lib/api/client";
import { CustomerOrder, listCustomerOrders } from "../../lib/api/customer-orders.api";
import styles from "./Pedidos.module.css";

type Semaphore = "green" | "yellow" | "red";

function getSession(): LoginResponse | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem("proma-session");
  if (!raw) return null;
  try { return JSON.parse(raw) as LoginResponse; } catch { return null; }
}

function daysSince(value: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));
}

function daysUntil(value: string | null | undefined): number | null {
  if (!value) return null;
  return Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000);
}

function formatDate(value: string | null | undefined, withTime = false): string {
  if (!value) return "Sin definir";
  return withTime ? new Date(value).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" }) : new Date(value).toLocaleDateString("es-AR", { dateStyle: "short" });
}

function progressOf(order: CustomerOrder): { completed: number; requested: number; percentage: number } {
  const requested = order.items.reduce((sum, item) => sum + item.requestedQuantity, 0);
  const completed = order.items.reduce((sum, item) => sum + item.completedQuantity, 0);
  return { requested, completed, percentage: requested ? Math.min(100, Math.round((completed / requested) * 100)) : 0 };
}

function semaphoreOf(order: CustomerOrder): Semaphore {
  if (order.status === "COMPLETO") return "green";
  const dueIn = daysUntil(order.probableDispatchAt);
  const progress = progressOf(order);
  if (dueIn !== null && dueIn < 0) return "red";
  if (progress.completed > 0 || (dueIn !== null && dueIn <= 3)) return "yellow";
  return "green";
}

function statusLabel(status: CustomerOrder["status"]): string {
  return status === "BORRADOR" ? "Borrador" : status === "ACTIVO" ? "Activo" : status === "COMPLETO" ? "Completo" : "Cancelado";
}

export default function PedidosPage() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"TODOS" | CustomerOrder["status"]>("TODOS");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const current = getSession();
    if (!current) {
      setError("Ingresá al sistema para ver los pedidos.");
      setLoading(false);
      return;
    }
    setLoading(true);
    void listCustomerOrders(current.accessToken, search)
      .then((response) => setOrders(response.items))
      .catch((reason: unknown) => setError(isUnauthorizedError(reason) ? "La sesión venció. Volvé a ingresar." : reason instanceof Error ? reason.message : "No se pudieron cargar los pedidos."))
      .finally(() => setLoading(false));
  }, [search]);

  const visibleOrders = useMemo(() => statusFilter === "TODOS" ? orders : orders.filter((order) => order.status === statusFilter), [orders, statusFilter]);
  const totals = useMemo(() => ({
    total: orders.length,
    active: orders.filter((order) => order.status === "ACTIVO").length,
    complete: orders.filter((order) => order.status === "COMPLETO").length,
    attention: orders.filter((order) => semaphoreOf(order) === "red").length,
  }), [orders]);

  return (
    <main className={styles.page}>
      <AppTopBar activeSection="orders" />
      <div className={styles.shell}>
        <header className={styles.header}>
          <div>
            <p className={styles.breadcrumb}>Gestión comercial / Seguimiento</p>
            <h1>Pedidos</h1>
            <p className={styles.subtitle}>La vista completa de lo solicitado por cada cliente y de su avance operativo.</p>
          </div>
          <Link className={styles.primaryButton} href="/pedidos/nuevo">+ Nuevo pedido</Link>
        </header>

        <section className={styles.summary} aria-label="Resumen de pedidos">
          <div><strong>{totals.total}</strong><span>Total</span></div>
          <div><strong>{totals.active}</strong><span>Activos</span></div>
          <div><strong>{totals.complete}</strong><span>Completos</span></div>
          <div className={totals.attention ? styles.summaryAlert : ""}><strong>{totals.attention}</strong><span>Requieren atención</span></div>
        </section>

        <section className={styles.toolbar} aria-label="Filtros de pedidos">
          <label className={styles.searchField}><span>Buscar pedido, cliente o referencia</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="PED-2026, cliente..." /></label>
          <label className={styles.filterField}><span>Estado</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}><option value="TODOS">Todos</option><option value="BORRADOR">Borrador</option><option value="ACTIVO">Activo</option><option value="COMPLETO">Completo</option><option value="CANCELADO">Cancelado</option></select></label>
          <span className={styles.resultCount}>{visibleOrders.length} de {orders.length} pedidos</span>
        </section>

        {error ? <p className={styles.error} role="alert">{error}</p> : null}
        {loading ? (
          <div className={styles.tableFrame}><div className={styles.loadingRow}>Cargando pedidos…</div><div className={styles.loadingRow}>Preparando composición y avance…</div></div>
        ) : visibleOrders.length ? (
          <div className={styles.tableFrame}>
            <table className={styles.table}>
              <thead><tr><th>Pedido</th><th>Cliente</th><th>Alta / días</th><th>Despacho probable</th><th>Composición</th><th>Avance</th><th>Creado por</th><th>Semáforo</th><th>Estado</th></tr></thead>
              <tbody>
                {visibleOrders.map((order) => {
                  const progress = progressOf(order);
                  const semaphore = semaphoreOf(order);
                  const dueIn = daysUntil(order.probableDispatchAt);
                  return <tr key={order.id}>
                    <td><Link className={styles.orderCode} href={"/pedidos/" + encodeURIComponent(order.internalCode)}>{order.internalCode}</Link><span className={styles.reference}>{order.externalCode || "Sin referencia"}</span></td>
                    <td><strong>{order.client.businessName}</strong><span className={styles.secondaryText}>{order.client.taxId || "Sin CUIT"}</span></td>
                    <td><strong>{formatDate(order.createdAt)}</strong><span className={styles.secondaryText}>{daysSince(order.createdAt)} días transcurridos</span></td>
                    <td><strong>{formatDate(order.probableDispatchAt)}</strong><span className={styles.secondaryText}>{dueIn === null ? "Sin fecha" : dueIn < 0 ? "Vencido hace " + Math.abs(dueIn) + " días" : dueIn + " días restantes"}</span></td>
                    <td><div className={styles.itemList}>{order.items.map((item) => <span key={item.id}><b>{item.article.name}</b><small>{item.article.code} · {item.completedQuantity}/{item.requestedQuantity}</small></span>)}</div></td>
                    <td><div className={styles.progressLabel}><strong>{progress.completed}/{progress.requested}</strong><span>{progress.percentage}%</span></div><div className={styles.progressTrack}><span style={{ width: String(progress.percentage) + "%" }} /></div></td>
                    <td><strong>{order.createdBy.fullName}</strong><span className={styles.secondaryText}>{formatDate(order.createdAt, true)}</span></td>
                    <td><span className={styles.semaphoreCell}><span className={styles.semaphore + " " + styles[semaphore]} title={semaphore === "red" ? "Pedido atrasado" : semaphore === "yellow" ? "Pedido en seguimiento" : "Pedido en curso"} /><span className={styles.semaphoreLabel}>{semaphore === "red" ? "Atención" : semaphore === "yellow" ? "Seguimiento" : "En curso"}</span></span></td>
                    <td><span className={styles.status + " " + styles[order.status.toLowerCase()]}>{statusLabel(order.status)}</span></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <section className={styles.emptyState}><div className={styles.emptyIcon}>⌕</div><h2>{orders.length ? "No hay pedidos con ese filtro" : "Todavía no hay pedidos cargados"}</h2><p>{orders.length ? "Probá cambiar el estado o limpiar la búsqueda." : "Creá el primer pedido para comenzar a registrar la composición y el avance."}</p>{!orders.length ? <Link className={styles.primaryButton} href="/pedidos/nuevo">Crear primer pedido</Link> : null}</section>
        )}
      </div>
    </main>
  );
}
