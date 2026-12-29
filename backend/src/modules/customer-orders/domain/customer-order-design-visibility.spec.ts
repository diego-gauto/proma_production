import { designStatusForOperations, orderHasDesignWork } from './customer-order-design-visibility';
import { OperationalOrderStatus, OperationalOrderType } from '../entities/operational-order.enums';

const operation = (operationType: OperationalOrderType, status: OperationalOrderStatus, approvedAt: string | null = null, tizadaAt: string | null = null) => ({ operationType, status, approvedAt, tizadaAt });

describe('customer order Design visibility', () => {
  it('defaults an item without a real approval to Falta aprobación', () => {
    expect(designStatusForOperations([])).toBe('FALTA_APROBACION');
    expect(designStatusForOperations([operation(OperationalOrderType.CORTE, OperationalOrderStatus.PENDIENTE)])).toBe('CORTE_SIN_APROBAR');
    expect(designStatusForOperations([operation(OperationalOrderType.CORTE, OperationalOrderStatus.PENDIENTE)], true)).toBe('ESPERANDO_TIZADA');
    expect(designStatusForOperations([], true)).toBe('APROBADO');
  });

  it('keeps an approved cut in Design until tizada is complete', () => {
    expect(designStatusForOperations([operation(OperationalOrderType.CORTE, OperationalOrderStatus.ESPERANDO_TIZADA, '2026-12-01')])).toBe('ESPERANDO_TIZADA');
  });

  it('removes a cut from Design after tizada, including legacy completed cuts without approvedAt', () => {
    expect(designStatusForOperations([operation(OperationalOrderType.CORTE, OperationalOrderStatus.LISTO, null, '2026-12-02')])).toBe('FUERA_DE_DISENO');
  });

  it('does not require Design approval for preparation-only work', () => {
    expect(designStatusForOperations([operation(OperationalOrderType.PREPARACION, OperationalOrderStatus.PARCIAL)])).toBe('EN_EXPEDICION');
  });

  it('summarizes approved work and preparation as Expedición for Design', () => {
    expect(designStatusForOperations([operation(OperationalOrderType.PROCESO, OperationalOrderStatus.ESPERANDO_PREPARACION, '2026-12-02')])).toBe('EN_EXPEDICION');
    expect(designStatusForOperations([operation(OperationalOrderType.PREPARACION, OperationalOrderStatus.PARCIAL)])).toBe('EN_EXPEDICION');
  });

  it('keeps an order visible only while at least one item needs Design', () => {
    expect(orderHasDesignWork([{ operations: [operation(OperationalOrderType.CORTE, OperationalOrderStatus.LISTO, null, '2026-12-02')] }])).toBe(false);
    expect(orderHasDesignWork([{ operations: [operation(OperationalOrderType.PREPARACION, OperationalOrderStatus.PARCIAL)] }])).toBe(false);
    expect(orderHasDesignWork([{ operations: [operation(OperationalOrderType.PREPARACION, OperationalOrderStatus.PENDIENTE)] }, { operations: [] }])).toBe(true);
    expect(orderHasDesignWork([{ operations: [], designApprovalStatus: 'APROBADO' }])).toBe(false);
    expect(orderHasDesignWork([{ operations: [operation(OperationalOrderType.CORTE, OperationalOrderStatus.PENDIENTE)], designApprovalStatus: 'ESPERA_APROBACION' }])).toBe(true);
  });
});
