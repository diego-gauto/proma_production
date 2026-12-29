import { SectorCode } from '../catalog/entities/catalog.enums';
import { isReadyForConfectionAssignment } from './customer-operation-readiness';

describe('isReadyForConfectionAssignment', () => {
  const base = {
    requestedQuantity: 10,
    details: { embroidery: { enabled: true }, printing: { enabled: true } },
  };

  it('requires every enabled decoration to be complete', () => {
    expect(isReadyForConfectionAssignment({ ...base, loads: [
      { sectorCode: SectorCode.CORTE, quantity: 10 },
      { sectorCode: SectorCode.BORDADO, quantity: 10 },
    ] })).toBe(false);
  });

  it('allows assignment when cut and every enabled decoration are complete', () => {
    expect(isReadyForConfectionAssignment({ ...base, loads: [
      { sectorCode: SectorCode.CORTE, quantity: 10 },
      { sectorCode: SectorCode.BORDADO, quantity: 10 },
      { sectorCode: SectorCode.ESTAMPADO, quantity: 10 },
    ] })).toBe(true);
  });
});
