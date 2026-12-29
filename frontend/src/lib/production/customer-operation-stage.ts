export type CustomerOperationStageLoad = {
  sectorCode?: string | null;
  quantity: number;
};

export type CustomerOperationStageInput = {
  operationType: 'CORTE' | 'PROCESO' | 'PREPARACION';
  requestedQuantity: number;
  tizadaAt?: string | null;
  details?: Record<string, unknown> | null;
  loads?: CustomerOperationStageLoad[];
};

export type CustomerOperationStage = 'DISEÑO' | 'CORTE' | 'BORDADO' | 'ESTAMPADO' | 'ATRAQUE' | 'PRODUCCIÓN' | 'EXPEDICIÓN';

function enabled(value: unknown): boolean {
  return value === true || (typeof value === 'object' && value !== null && (value as { enabled?: unknown }).enabled === true);
}

function completedQuantity(operation: CustomerOperationStageInput, sectorCode: string): number {
  return (operation.loads ?? [])
    .filter((load) => (load.sectorCode ?? 'CORTE') === sectorCode)
    .reduce((total, load) => total + load.quantity, 0);
}

export function isCustomerOperationSectorComplete(operation: CustomerOperationStageInput, sectorCode: string): boolean {
  return completedQuantity(operation, sectorCode) >= operation.requestedQuantity;
}

export function currentCustomerOperationStage(operation: CustomerOperationStageInput): CustomerOperationStage {
  if (operation.operationType === 'PREPARACION') return 'EXPEDICIÓN';
  if (operation.operationType !== 'CORTE') return 'PRODUCCIÓN';
  if (!operation.tizadaAt) return 'DISEÑO';
  if (completedQuantity(operation, 'CORTE') < operation.requestedQuantity) return 'CORTE';

  const details = operation.details ?? {};
  if (enabled(details.embroidery) && completedQuantity(operation, 'BORDADO') < operation.requestedQuantity) return 'BORDADO';
  if (enabled(details.printing) && completedQuantity(operation, 'ESTAMPADO') < operation.requestedQuantity) return 'ESTAMPADO';
  if (enabled(details.atraque) && completedQuantity(operation, 'ATRAQUE') < operation.requestedQuantity) return 'ATRAQUE';
  return 'PRODUCCIÓN';
}

export function customerOperationStageLabel(operation: CustomerOperationStageInput): string {
  const stage = currentCustomerOperationStage(operation);
  return stage === 'DISEÑO' ? 'Diseño' : stage[0] + stage.slice(1).toLowerCase();
}
