import { UserRole } from '../../users/entities/user.enums';
import { AuthenticatedUser } from '../../auth/types/authenticated-user.type';

export type CustomerOrderAccessKind = 'ADMIN' | 'DESIGN' | 'PRODUCTION' | 'EXPEDITION' | 'NONE';

export type CustomerOrderAccess = {
  kind: CustomerOrderAccessKind;
  canReadAll: boolean;
  canReadDesignQueue: boolean;
};

type AccessIdentity = Pick<AuthenticatedUser, 'role' | 'isDesign' | 'isProduction' | 'isExpedition'>;

export function customerOrderAccessFor(user: AccessIdentity): CustomerOrderAccess {
  if (user.role === UserRole.ADMIN) return { kind: 'ADMIN', canReadAll: true, canReadDesignQueue: true };
  if (user.isDesign) return { kind: 'DESIGN', canReadAll: false, canReadDesignQueue: true };
  if (user.isProduction) return { kind: 'PRODUCTION', canReadAll: true, canReadDesignQueue: false };
  if (user.isExpedition) return { kind: 'EXPEDITION', canReadAll: false, canReadDesignQueue: false };
  return { kind: 'NONE', canReadAll: false, canReadDesignQueue: false };
}
