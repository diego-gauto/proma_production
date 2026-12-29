"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppTopBar } from "../../components/layout/AppTopBar/AppTopBar";
import { isUnauthorizedError, LoginResponse } from "../../lib/api/client";
import { CustomerOrder, listCustomerOrders } from "../../lib/api/customer-orders.api";
import styles from "./Pedidos.module.css";

type Semaphore = "green" | "yellow" | "red";
type SearchMode = "order" | "client";
type OrderFilter = "all" | "overdue" | "risk" | "onTime";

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

function formatDate(value: string | null | undefined): string {
  if (!value) return "Sin definir";
  return new Date(value).toLocaleDateString("es-AR", { dateStyle: "short" });
}

function progressOf(order: CustomerOrder): { completed: number; requested: number; percentage: number } {
  const requested = order.items.reduce((sum, item) => sum + item.requestedQuantity, 0);
  const completed = order.items.reduce((sum, item) => sum + item.completedQuantity, 0);
  return { requested, completed, percentage: requested ? Math.min(100, Math.round((completed / requested) * 100)) : 0 };
}

function complianceOf(order: CustomerOrder): Semaphore {
  if (order.status === "COMPLETO") return "green";
  const dueIn = daysUntil(order.probableDispatchAt);
  const progress = progressOf(order);
  if (dueIn !== null && dueIn < 0) return "red";
  if (progress.completed > 0 || (dueIn !== null && dueIn <= 3)) return "yellow";
  return "green";
}

function complianceLabel(value: Semaphore): string {
  return value === "red" ? "Atrasado" : value === "yellow" ? "En riesgo" : "A tiempo";
}

function statusLabel(status: CustomerOrder["status"]): string {
  return status === "BORRADOR" ? "Borrador" : status === "ACTIVO" ? "Activo" : status === "COMPLETO" ? "Completo" : "Cancelado";
}

export default function PedidosPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [search, setSearch] = useState("");
  const [draftSearch, setDraftSearch] = useState("");
  const [searchMode, setSearchMode] = useState<SearchMode>("order");
  const [searchOpen, setSearchOpen] = useState(false);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
  const [currentUser, setCurrentUser] = useState<LoginResponse["user"] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const current = getSession();
    if (!current) {
      setError("Ingresá al sistema para ver los pedidos.");
      setLoading(false);
      return;
    }
    setCurrentUser(current.user);
    setLoading(true);
    void listCustomerOrders(current.accessToken, search, searchMode, current.user.isExpedition ? 'expedition' : current.user.isDesign ? 'design' : undefined)
      .then((response) => setOrders(response.items))
      .catch((reason: unknown) => setError(isUnauthorizedError(reason) ? "La sesión venció. Volvé a ingresar." : reason instanceof Error ? reason.message : "No se pudieron cargar los pedidos."))
      .finally(() => setLoading(false));
  }, [search, searchMode]);

  const filterCounts = useMemo(() => ({
    all: orders.length,
    overdue: orders.filter((order) => complianceOf(order) === "red").length,
    risk: orders.filter((order) => complianceOf(order) === "yellow").length,
    onTime: orders.filter((order) => complianceOf(order) === "green").length,
  }), [orders]);
  const visibleOrders = useMemo(() => orders.filter((order) => {
    if (orderFilter === "overdue") return complianceOf(order) === "red";
    if (orderFilter === "risk") return complianceOf(order) === "yellow";
    if (orderFilter === "onTime") return complianceOf(order) === "green";
    return true;
  }), [orderFilter, orders]);
  const totals = useMemo(() => ({
    requested: visibleOrders.reduce((sum, order) => sum + order.items.reduce((itemsSum, item) => itemsSum + item.requestedQuantity, 0), 0),
    completed: visibleOrders.reduce((sum, order) => sum + order.items.reduce((itemsSum, item) => itemsSum + item.completedQuantity, 0), 0),
  }), [visibleOrders]);
  const showStatus = Boolean(search && searchMode === "client");
  const activeOrders = orders.filter((order) => order.status === "ACTIVO").length;
  const canCreateOrders = currentUser?.role === "ADMIN";
  const filterOptions: { key: OrderFilter; label: string }[] = [
    { key: "all", label: "Todos" },
    { key: "overdue", label: "Atrasado" },
    { key: "risk", label: "En riesgo" },
    { key: "onTime", label: "A tiempo" },
  ];
  const filterTone: Record<OrderFilter, string> = { all: styles.filterAll, overdue: styles.filterOverdue, risk: styles.filterRisk, onTime: styles.filterOnTime };

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(draftSearch.trim());
    setSearchOpen(false);
  }

  function clearSearch() {
    setDraftSearch("");
    setSearch("");
    setSearchMode("order");
    setSearchOpen(false);
  }

  function logout() {
    window.localStorage.removeItem("proma-session");
    window.location.assign("/");
  }

  return (
    <main className={styles.page}>
      <AppTopBar activeSection="orders" userFullName={currentUser?.fullName} userEmail={currentUser?.email} onLogout={logout} isDesignUser={currentUser?.isDesign} isExpeditionUser={currentUser?.isExpedition} isProductionUser={currentUser?.isProduction} />
      <div className={styles.shell}>
        <header className={styles.header}>
          <div>
            <h1>Pedidos</h1>
            <div className={styles.headerMeta}><strong>{orders.length} pedidos</strong><span aria-hidden="true">/</span><span>{activeOrders} en curso</span></div>
          </div>
          <div className={styles.headerActions}>
            {canCreateOrders ? <Link className={styles.primaryButton} href="/pedidos/nuevo">+ Nuevo pedido</Link> : null}
          </div>
        </header>

        <div className={styles.filterBar} role="tablist" aria-label="Filtrar pedidos">
          <div className={styles.filterOptions}>{filterOptions.map((option) => <button key={option.key} className={(orderFilter === option.key ? styles.filterActive : styles.filterButton) + " " + filterTone[option.key]} type="button" role="tab" aria-selected={orderFilter === option.key} onClick={() => setOrderFilter(option.key)}>{option.label}<span>{filterCounts[option.key]}</span></button>)}</div>
          <button className={styles.searchTrigger} type="button" onClick={() => setSearchOpen(true)}><span className={styles.searchIcon} aria-hidden="true" />Buscar pedido o cliente...</button>
        </div>
        {search ? <div className={styles.activeSearch}>Búsqueda por {searchMode === "client" ? "cliente" : "número de pedido"}: <strong>{search}</strong><button type="button" onClick={clearSearch}>Limpiar</button></div> : null}
        {error ? <p className={styles.error} role="alert">{error}</p> : null}

        {loading ? (
          <div className={styles.tableFrame}><div className={styles.loadingRow}>Cargando pedidos…</div></div>
        ) : visibleOrders.length ? (
          <div className={styles.tableFrame}>
            <table className={styles.table}>
              <thead><tr><th>Pedido</th><th>Cliente</th><th>Alta</th><th>Días</th><th>Despacho</th><th>Avance</th><th>Situación</th>{showStatus ? <th>Estado</th> : null}<th aria-label="Abrir detalle" /></tr></thead>
              <tbody>
                {visibleOrders.map((order) => {
                  const progress = progressOf(order);
                  const compliance = complianceOf(order);
                  const dueIn = daysUntil(order.probableDispatchAt);
                  return <tr key={order.id} className={styles.clickableRow} onClick={() => router.push("/pedidos/" + encodeURIComponent(order.internalCode))} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") router.push("/pedidos/" + encodeURIComponent(order.internalCode)); }} tabIndex={0}>
                    <td><Link className={styles.orderCode} href={"/pedidos/" + encodeURIComponent(order.internalCode)}>{order.internalCode}</Link></td>
                    <td><strong>{order.client.businessName}</strong></td>
                    <td>{formatDate(order.createdAt)}</td>
                    <td className={styles.numeric}>{daysSince(order.createdAt)}</td>
                    <td><span>{formatDate(order.probableDispatchAt)}</span><small>{dueIn === null ? "Sin fecha" : dueIn < 0 ? "Vencido" : dueIn + " días restantes"}</small></td>
                    <td><div className={styles.progressLabel}><strong>{progress.completed}/{progress.requested}</strong><span>{progress.percentage}%</span></div><div className={styles.progressTrack}><span style={{ width: String(progress.percentage) + "%" }} /></div></td>
                    <td><span className={styles.complianceCell}><span className={styles.semaphore + " " + styles[compliance]} /><span>{complianceLabel(compliance)}</span></span></td>
                    {showStatus ? <td><span className={styles.status + " " + styles[order.status.toLowerCase()]}>{statusLabel(order.status)}</span></td> : null}
                    <td className={styles.arrowCell}><Link className={styles.rowArrow} href={"/pedidos/" + encodeURIComponent(order.internalCode)} aria-label={"Ver detalle de " + order.internalCode}><span className={styles.rowArrowIcon} aria-hidden="true" /></Link></td>
                  </tr>;
                })}
              </tbody>
            </table>
            <footer className={styles.tableFooter}>{visibleOrders.length} pedidos · {totals.completed} de {totals.requested} unidades completadas</footer>
          </div>
        ) : (
          <section className={styles.emptyState}><h2>{orders.length ? "No hay pedidos en este filtro" : "No hay pedidos cargados"}</h2><p>Creá el primer pedido para comenzar.</p>{canCreateOrders ? <Link className={styles.primaryButton} href="/pedidos/nuevo">Crear primer pedido</Link> : null}</section>
        )}
      </div>

      {searchOpen ? <div className={styles.modalBackdrop} role="presentation" onMouseDown={() => setSearchOpen(false)}><section className={styles.searchModal} role="dialog" aria-modal="true" aria-labelledby="search-orders-title" onMouseDown={(event) => event.stopPropagation()}><div className={styles.modalHeader}><div><p className={styles.modalEyebrow}>Filtro de listado</p><h2 id="search-orders-title">Buscar pedidos</h2></div><button className={styles.modalClose} type="button" aria-label="Cerrar búsqueda" onClick={() => setSearchOpen(false)}>×</button></div><form onSubmit={submitSearch}><fieldset className={styles.searchFieldset}><legend>Buscar por</legend><div className={styles.searchModes} role="group" aria-label="Criterio de búsqueda"><button className={searchMode === "order" ? styles.searchModeActive : styles.searchModeButton} type="button" aria-pressed={searchMode === "order"} onClick={() => setSearchMode("order")}>Número de pedido<span>PED-2026-000001</span></button><button className={searchMode === "client" ? styles.searchModeActive : styles.searchModeButton} type="button" aria-pressed={searchMode === "client"} onClick={() => setSearchMode("client")}>Cliente<span>Nombre o razón social</span></button></div></fieldset><label className={styles.searchInputLabel}>Texto de búsqueda<input autoFocus value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} placeholder={searchMode === "order" ? "Ej. PED-2026-000001" : "Ej. Auditoría Cliente"} /></label><div className={styles.modalActions}><button className={styles.modalSecondaryButton} type="button" onClick={clearSearch}>Limpiar</button><button className={styles.primaryButton} type="submit">Buscar pedidos</button></div></form></section></div> : null}
    </main>
  );
}
