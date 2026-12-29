export type CustomerOrderApprovalAction = "PRODUCTO" | "BORDADO" | "ESTAMPADO";

export type ApprovalOperation = {
  operationType?: string;
  details?: Record<string, unknown> | null;
};

export type CustomerOrderApprovalActionInput = {
  designStatus: "FALTA_APROBACION" | "CORTE_SIN_APROBAR" | "APROBADO" | "ESPERANDO_TIZADA" | "EN_EXPEDICION" | "FUERA_DE_DISENO";
  embroideryApprovalStatus?: "PENDIENTE" | "APROBADO" | "NO_APLICA";
  printingApprovalStatus?: "PENDIENTE" | "APROBADO" | "NO_APLICA";
  operations: ApprovalOperation[];
};

function isExplicitlyDisabled(operations: ApprovalOperation[], key: "embroidery" | "printing"): boolean {
  return operations.some((operation) => {
    const value = operation.details?.[key];
    if (typeof value === "boolean") return value === false;
    return typeof value === "object" && value !== null && (value as { enabled?: unknown }).enabled === false;
  });
}

function isDecorationRequired(item: CustomerOrderApprovalActionInput, key: "embroidery" | "printing"): boolean {
  if (item.operations.length === 0) return true;
  const productionOperations = item.operations.filter((operation) => operation.operationType !== "PREPARACION");
  if (productionOperations.length === 0) return false;
  return !isExplicitlyDisabled(productionOperations, key);
}

function pendingDecorations(item: CustomerOrderApprovalActionInput): CustomerOrderApprovalAction[] {
  if (item.designStatus === "EN_EXPEDICION" || item.designStatus === "FUERA_DE_DISENO") return [];
  const actions: CustomerOrderApprovalAction[] = [];
  const hasProductionOperation = item.operations.some((operation) => operation.operationType !== "PREPARACION");
  const isPending = (status: CustomerOrderApprovalActionInput["embroideryApprovalStatus"] | CustomerOrderApprovalActionInput["printingApprovalStatus"]) => status !== "APROBADO" && (status !== "NO_APLICA" || !hasProductionOperation);
  if (isDecorationRequired(item, "embroidery") && isPending(item.embroideryApprovalStatus)) actions.push("BORDADO");
  if (isDecorationRequired(item, "printing") && isPending(item.printingApprovalStatus)) actions.push("ESTAMPADO");
  return actions;
}

export function getCustomerOrderApprovalActions(item: CustomerOrderApprovalActionInput): CustomerOrderApprovalAction[] {
  if (item.designStatus === "EN_EXPEDICION" || item.designStatus === "FUERA_DE_DISENO") return [];
  const actions: CustomerOrderApprovalAction[] = [];
  if (item.designStatus === "FALTA_APROBACION" || item.designStatus === "CORTE_SIN_APROBAR") actions.push("PRODUCTO");
  actions.push(...pendingDecorations(item));
  return actions;
}

export function getPendingDesignApprovalMessages(item: CustomerOrderApprovalActionInput): string[] {
  return pendingDecorations(item).map((action) => action === "BORDADO" ? "Falta aprobar Bordado" : "Falta aprobar Estampado");
}
