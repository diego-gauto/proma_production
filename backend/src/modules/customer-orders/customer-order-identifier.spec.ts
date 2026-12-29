import { isCustomerOrderUuid } from './customer-order-identifier';

describe('isCustomerOrderUuid', () => {
  it('accepts UUID identifiers', () => {
    expect(isCustomerOrderUuid('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
  });

  it('rejects internal order codes', () => {
    expect(isCustomerOrderUuid('PED-2026-000003')).toBe(false);
  });
});
