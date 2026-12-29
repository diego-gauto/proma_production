import { OperationalOrderStatus, OperationalOrderType } from '../entities/operational-order.enums';

export type DesignItemStatus = 'FALTA_APROBACION' | 'CORTE_SIN_APROBAR' | 'APROBADO' | 'ESPERANDO_TIZADA' | 'EN_EXPEDICION' | 'FUERA_DE_DISENO';

type DesignOperation = {
  operationType: OperationalOrderType;
  status: OperationalOrderStatus;
  approvedAt?: Date | string | null;
  tizadaAt?: Date | string | null;
};

export function designStatusForOperations(operations: DesignOperation[] = [], itemApproved = false): DesignItemStatus {
  const active = operations.filter((operation) => operation.status !== OperationalOrderStatus.CANCELADO);
  const cutting = active.find((operation) => operation.operationType === OperationalOrderType.CORTE);
  if (cutting) {
    if (cutting.tizadaAt) return 'FUERA_DE_DISENO';
    if (!itemApproved && !cutting.approvedAt) return 'CORTE_SIN_APROBAR';
    return 'ESPERANDO_TIZADA';
  }

  const process = active.find((operation) => operation.operationType === OperationalOrderType.PROCESO);
  if (process) return process.approvedAt || itemApproved ? 'EN_EXPEDICION' : 'FALTA_APROBACION';

  // Preparación la genera Producción y no requiere aprobación de Diseño.
  if (active.some((operation) => operation.operationType === OperationalOrderType.PREPARACION)) return 'EN_EXPEDICION';
  return itemApproved ? 'APROBADO' : 'FALTA_APROBACION';
}

export function orderHasDesignWork(items: Array<{ operations?: DesignOperation[]; designApprovalStatus?: string | null }>): boolean {
  return items.some((item) => {
    const status = designStatusForOperations(item.operations ?? [], item.designApprovalStatus === 'APROBADO');
    return status !== 'FUERA_DE_DISENO' && status !== 'EN_EXPEDICION' && status !== 'APROBADO';
  });
}
