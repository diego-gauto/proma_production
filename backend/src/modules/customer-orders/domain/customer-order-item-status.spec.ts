import {
  CustomerOrderItemStatus,
  deriveCustomerOrderItemStatus,
} from './customer-order-item-status';

describe('deriveCustomerOrderItemStatus', () => {
  it('keeps a production item pending when it has no completed execution', () => {
    expect(
      deriveCustomerOrderItemStatus({
        requestedQuantity: 100,
        completedQuantity: 0,
        hasActiveExecution: false,
      }),
    ).toBe(CustomerOrderItemStatus.PENDIENTE);
  });

  it('marks a production item as in execution when work started but none is complete', () => {
    expect(
      deriveCustomerOrderItemStatus({
        requestedQuantity: 100,
        completedQuantity: 0,
        hasActiveExecution: true,
      }),
    ).toBe(CustomerOrderItemStatus.EN_EJECUCION);
  });

  it('marks a production item partial when some quantity is complete', () => {
    expect(
      deriveCustomerOrderItemStatus({
        requestedQuantity: 100,
        completedQuantity: 60,
        hasActiveExecution: true,
      }),
    ).toBe(CustomerOrderItemStatus.PARCIAL);
  });

  it('marks an item ready when completed quantity reaches or exceeds the request', () => {
    expect(
      deriveCustomerOrderItemStatus({
        requestedQuantity: 100,
        completedQuantity: 100,
        hasActiveExecution: false,
      }),
    ).toBe(CustomerOrderItemStatus.LISTO);

    expect(
      deriveCustomerOrderItemStatus({
        requestedQuantity: 100,
        completedQuantity: 120,
        hasActiveExecution: false,
      }),
    ).toBe(CustomerOrderItemStatus.LISTO);
  });

  it('uses the same lifecycle for a purchased item prepared through partial loads', () => {
    expect(
      deriveCustomerOrderItemStatus({
        requestedQuantity: 20,
        completedQuantity: 8,
        hasActiveExecution: false,
      }),
    ).toBe(CustomerOrderItemStatus.PARCIAL);
  });
});
