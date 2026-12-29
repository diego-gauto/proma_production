import { sumSectorQuantities } from './customer-order-operation-progress';

describe('customer operation sector progress', () => {
  it('sums only the loads for the sector being completed', () => {
    expect(sumSectorQuantities([
      { sectorCode: 'CORTE', quantity: 44 },
      { sectorCode: 'BORDADO', quantity: 8 },
      { sectorCode: 'BORDADO', quantity: 36 },
    ], 'BORDADO')).toBe(44);
  });
});
