import { PermissionAction, UserRole } from '../users/entities/user.enums';
import { SectorCode } from '../catalog/entities/catalog.enums';
import { dashboardSectorScope } from './dashboard-access';

test('production users can see every sector', () => {
  expect(dashboardSectorScope({
    role: UserRole.USER,
    email: 'proveedores@promatesrl.com',
    isProduction: true,
    permissions: [],
  })).toBeNull();
});

test('sector users remain restricted to their granted sectors', () => {
  expect(dashboardSectorScope({
    role: UserRole.USER,
    email: 'corte@example.com',
    isProduction: false,
    permissions: [{ sectorCode: SectorCode.CORTE, action: PermissionAction.VER, isAllowed: true }],
  })).toEqual([SectorCode.CORTE]);
});
test("the produccion account is not treated as a global Production account", () => {
  expect(dashboardSectorScope({
    role: UserRole.USER,
    email: "produccion@promatexsrl.com",
    isProduction: false,
    permissions: [{ sectorCode: SectorCode.CORTE, action: PermissionAction.VER, isAllowed: true }],
  })).toEqual([SectorCode.CORTE]);
});
