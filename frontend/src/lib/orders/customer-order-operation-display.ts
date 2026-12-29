type OperationSizeSource = {
  details?: Record<string, unknown> | null;
};

export type OperationSizeEntry = { label: string; quantity: number };

export function getOperationSizeEntries(operation: OperationSizeSource, fallback: OperationSizeEntry[]): OperationSizeEntry[] {
  const rawSizes = operation.details?.sizes;
  if (!rawSizes || typeof rawSizes !== "object" || Array.isArray(rawSizes)) return fallback;
  const entries = Object.entries(rawSizes)
    .map(([label, quantity]) => ({ label, quantity: Number(quantity) || 0 }))
    .filter(({ label }) => label.trim().length > 0);
  if (!entries.length) return fallback;
  const byLabel = new Map(entries.map((entry) => [entry.label, entry.quantity]));
  const ordered = fallback
    .filter(({ label }) => byLabel.has(label))
    .map(({ label }) => ({ label, quantity: byLabel.get(label) ?? 0 }));
  const fallbackLabels = new Set(fallback.map(({ label }) => label));
  return [...ordered, ...entries.filter(({ label }) => !fallbackLabels.has(label))];
}


type OperationStatusInput = {
  operationType: "CORTE" | "PROCESO" | "PREPARACION";
  status: "PENDIENTE" | "EN_EJECUCION" | "PARCIAL" | "LISTO" | "CANCELADO";
  requestedQuantity: number;
  completedQuantity: number;
  tizadaAt?: string | null;
};

export function operationTypeLabel(operationType: OperationStatusInput["operationType"]): string {
  return operationType === "CORTE" ? "Orden de corte" : operationType === "PROCESO" ? "Orden de trabajo" : "Orden de preparación";
}

export function operationStatusLabel(operation: OperationStatusInput): string {
  if (operation.operationType === "CORTE" && !operation.tizadaAt) return "Tizada pendiente";
  if (operation.status === "LISTO") return "Lista";
  if (operation.status === "PARCIAL") return "Parcial";
  if (operation.status === "EN_EJECUCION") return "En ejecución";
  return "Pendiente";
}
