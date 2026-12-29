export enum CustomerOrderStatus {
  BORRADOR = 'BORRADOR',
  ACTIVO = 'ACTIVO',
  COMPLETO = 'COMPLETO',
  CANCELADO = 'CANCELADO',
}

export enum CustomerOrderTrackingStatus {
  A_TIEMPO = 'A_TIEMPO',
  EN_RIESGO = 'EN_RIESGO',
  ATRASADO = 'ATRASADO',
  PREPARADO = 'PREPARADO',
  DESPACHADO = 'DESPACHADO',
}

export enum CustomerOrderItemOperationType {
  CORTE = 'CORTE',
  PROCESO = 'PROCESO',
  COMPRA = 'COMPRA',
}
