export enum CustomerOrderItemStatus {
  PENDIENTE = 'PENDIENTE',
  EN_EJECUCION = 'EN_EJECUCION',
  PARCIAL = 'PARCIAL',
  LISTO = 'LISTO',
  CANCELADO = 'CANCELADO',
}

export type CustomerOrderItemStatusInput = {
  requestedQuantity: number;
  completedQuantity: number;
  hasActiveExecution: boolean;
};

export function deriveCustomerOrderItemStatus(
  input: CustomerOrderItemStatusInput,
): CustomerOrderItemStatus {
  if (input.completedQuantity >= input.requestedQuantity) {
    return CustomerOrderItemStatus.LISTO;
  }

  if (input.completedQuantity > 0) {
    return CustomerOrderItemStatus.PARCIAL;
  }

  return input.hasActiveExecution
    ? CustomerOrderItemStatus.EN_EJECUCION
    : CustomerOrderItemStatus.PENDIENTE;
}
