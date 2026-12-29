import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../modules/users/entities/user.enums';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const DESIGN_ACCESS_KEY = 'designAccess';
export const DesignAccess = () => SetMetadata(DESIGN_ACCESS_KEY, true);

export const NON_DESIGN_ACCESS_KEY = 'nonDesignAccess';
export const NonDesignAccess = () => SetMetadata(NON_DESIGN_ACCESS_KEY, true);

export const PRODUCTION_ACCESS_KEY = 'productionAccess';
export const ProductionAccess = () => SetMetadata(PRODUCTION_ACCESS_KEY, true);

export const CUSTOMER_ORDER_VIEW_ACCESS_KEY = 'customerOrderViewAccess';
export const CustomerOrderViewAccess = () => SetMetadata(CUSTOMER_ORDER_VIEW_ACCESS_KEY, true);
