import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RolesGuard } from './roles.guard.js';
import { UserRole } from '../auth.types.js';

function makeContext(user: object | null, handler: object = {}, klass: object = {}): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => klass,
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
  });

  it('returns true when no roles are required', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    const guard = new RolesGuard(reflector);
    expect(guard.canActivate(makeContext({ role: UserRole.Customer }))).toBe(true);
  });

  it('returns true when user has required role', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.Admin]);
    const guard = new RolesGuard(reflector);
    expect(guard.canActivate(makeContext({ role: UserRole.Admin }))).toBe(true);
  });

  it('throws ForbiddenException when user role does not match', () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.Admin]);
    const guard = new RolesGuard(reflector);
    expect(() => guard.canActivate(makeContext({ role: UserRole.Customer }))).toThrow(ForbiddenException);
  });
});
