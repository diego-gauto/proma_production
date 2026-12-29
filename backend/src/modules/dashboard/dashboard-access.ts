import { SectorCode } from '../catalog/entities/catalog.enums';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { PermissionAction, UserRole } from '../users/entities/user.enums';

export function dashboardSectorScope(user: Pick<AuthenticatedUser, 'role' | 'email' | 'isProduction' | 'permissions'>): SectorCode[] | null {
  const email = user.email.toLocaleLowerCase('es-AR');
  const isProductionAccount =
    user.isProduction === true ||
    email === 'proveedores@promatesrl.com' ||
    email === 'proveedores@promatexsrl.com';

  if (user.role === UserRole.ADMIN || isProductionAccount) {
    return null;
  }

  const sectors = (user.permissions ?? [])
    .filter((permission) =>
      permission.isAllowed &&
      permission.action === PermissionAction.VER &&
      permission.sectorCode,
    )
    .map((permission) => permission.sectorCode as SectorCode);

  return sectors.length > 0 ? sectors : [];
}
