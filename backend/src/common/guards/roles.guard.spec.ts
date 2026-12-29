import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { RolesGuard } from './roles.guard';
import { UserRole } from '../../modules/users/entities/user.enums';

function contextWithUser(user: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
    getHandler: () => contextWithUser,
    getClass: () => Object,
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it('allows Admin when Admin role is required', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRole.ADMIN]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(contextWithUser({ role: UserRole.ADMIN }))).toBe(
      true,
    );
  });

  it('rejects User when Admin role is required', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRole.ADMIN]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(contextWithUser({ role: UserRole.USER }))).toBe(
      false,
    );
  });
  it("allows Production to create an operation without a CREAR permission row", () => {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => key === "productionAccess" ? true : key === "permissions" ? [{ action: "CREAR" }] : undefined),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(contextWithUser({ role: UserRole.USER, isProduction: true, permissions: [] }))).toBe(true);
  });

  it("rejects Design from the Production-only operation creation endpoint", () => {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => key === "productionAccess" ? true : undefined),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(contextWithUser({ role: UserRole.USER, isDesign: true, isProduction: false }))).toBe(false);
  });
});
