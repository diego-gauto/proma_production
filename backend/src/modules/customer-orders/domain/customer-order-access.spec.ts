import { UserRole } from '../../users/entities/user.enums';
import { customerOrderAccessFor } from './customer-order-access';

describe('customerOrderAccessFor', () => {
  it('gives administration full access', () => {
    expect(customerOrderAccessFor({ role: UserRole.ADMIN })).toEqual({ kind: 'ADMIN', canReadAll: true, canReadDesignQueue: true });
  });

  it('gives Design only its active queue', () => {
    expect(customerOrderAccessFor({ role: UserRole.USER, isDesign: true })).toEqual({ kind: 'DESIGN', canReadAll: false, canReadDesignQueue: true });
  });

  it('gives Production full customer-order visibility', () => {
    expect(customerOrderAccessFor({ role: UserRole.USER, isProduction: true })).toEqual({ kind: 'PRODUCTION', canReadAll: true, canReadDesignQueue: false });
  });

  it('does not grant customer-order access to an unrelated sector', () => {
    expect(customerOrderAccessFor({ role: UserRole.USER })).toEqual({ kind: 'NONE', canReadAll: false, canReadDesignQueue: false });
  });
});
