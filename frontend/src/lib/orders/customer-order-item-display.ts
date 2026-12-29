import { getPendingDesignApprovalMessages, type ApprovalOperation, type CustomerOrderApprovalActionInput } from "./customer-order-approval-actions";
type CustomerOrderItemApprovalState = {
  designStatus: "FALTA_APROBACION" | "CORTE_SIN_APROBAR" | "APROBADO" | "ESPERANDO_TIZADA" | "EN_EXPEDICION" | "FUERA_DE_DISENO";
  embroideryApprovalStatus?: "PENDIENTE" | "APROBADO" | "NO_APLICA";
  printingApprovalStatus?: "PENDIENTE" | "APROBADO" | "NO_APLICA";
  operations?: ApprovalOperation[];
};

export type CustomerOrderApprovalMessage = { text: string; approved: boolean };

type CustomerOrderItemOperationState = {
  operationType: "CORTE" | "PROCESO" | "PREPARACION";
  status: "PENDIENTE" | "EN_EJECUCION" | "PARCIAL" | "LISTO" | "CANCELADO" | "ESPERANDO_TIZADA" | "ESPERANDO_PREPARACION";
};

export function getCustomerOrderItemApprovalDisplay(item: CustomerOrderItemApprovalState): { articleStatus: string; articleApproved: boolean; pendingMessages: string[]; decorationMessages: CustomerOrderApprovalMessage[] } {
  const articleApproved = item.designStatus !== "FALTA_APROBACION" && item.designStatus !== "CORTE_SIN_APROBAR";
  const articleStatus = articleApproved ? "Artículo aprobado" : "Falta aprobar Producto";
  const decorationMessages: CustomerOrderApprovalMessage[] = [];
  const approvalInput: CustomerOrderApprovalActionInput = { ...item, operations: item.operations ?? [] };
  const pendingMessages = new Set(getPendingDesignApprovalMessages(approvalInput));
  if (item.embroideryApprovalStatus === "APROBADO") decorationMessages.push({ text: "Bordado aprobado", approved: true });
  else if (pendingMessages.has("Falta aprobar Bordado")) decorationMessages.push({ text: "Falta aprobar Bordado", approved: false });
  if (item.printingApprovalStatus === "APROBADO") decorationMessages.push({ text: "Estampado aprobado", approved: true });
  else if (pendingMessages.has("Falta aprobar Estampado")) decorationMessages.push({ text: "Falta aprobar Estampado", approved: false });
  return {
    articleStatus,
    articleApproved,
    pendingMessages: decorationMessages.filter((message) => !message.approved).map((message) => message.text),
    decorationMessages,
  };
}


export function getCustomerOrderItemStatus(item: CustomerOrderItemApprovalState, activeOperation?: CustomerOrderItemOperationState) {
  const display = getCustomerOrderItemApprovalDisplay(item);
  if (activeOperation?.operationType === "PREPARACION") {
    return {
      ...display,
      articleStatus: activeOperation.status === "LISTO" ? "Preparado" : activeOperation.status === "PARCIAL" ? "Preparación parcial" : "En preparación",
    };
  }
  return display;
}
