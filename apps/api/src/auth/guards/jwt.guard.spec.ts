import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { JwtGuard } from './jwt.guard.js';
import { SupabaseService } from '../../common/supabase/supabase.service.js';
import { UsersService } from '../../users/users.service.js';
import { UserRole } from '../auth.types.js';

// --- Helpers ---

function makeContext(
  headers: Record<string, string> = {},
  handler: object = {},
  klass: object = {},
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => klass,
    switchToHttp: () => ({
      getRequest: () => ({ headers, user: undefined }),
    }),
  } as unknown as ExecutionContext;
}

function makeSupabase(result: { data: { user: object | null }; error: object | null }) {
  return {
    getClient: () => ({
      auth: {
        getUser: vi.fn().mockResolvedValue(result),
      },
    }),
  } as unknown as SupabaseService;
}

function makeUsersService(profileOverides: Partial<{ id: string; email: string; role: UserRole }> = {}) {
  return {
    upsertFromAuth: vi.fn().mockImplementation(async (input: { id: string; email?: string }) => ({
      id: input.id,
      email: input.email ?? 'test@example.com',
      role: profileOverides.role ?? UserRole.Customer,
      fullName: null,
      phone: null,
      avatarUrl: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...profileOverides,
    })),
  } as unknown as UsersService;
}

// --- Tests ---

describe('JwtGuard', () => {
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
  });

  it('passes when route is @Public()', async () => {
    // Simulate a reflector that returns true for IS_PUBLIC_KEY
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
    const guard = new JwtGuard(
      reflector,
      makeSupabase({ data: { user: null }, error: null }),
      makeUsersService(),
    );
    const result = await guard.canActivate(makeContext());
    expect(result).toBe(true);
  });

  it('throws UnauthorizedException when no token is provided', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const guard = new JwtGuard(
      reflector,
      makeSupabase({ data: { user: null }, error: null }),
      makeUsersService(),
    );
    await expect(guard.canActivate(makeContext())).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException when Supabase returns an error', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const guard = new JwtGuard(
      reflector,
      makeSupabase({ data: { user: null }, error: { message: 'invalid token' } }),
      makeUsersService(),
    );
    const ctx = makeContext({ authorization: 'Bearer bad-token' });
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('attaches user to request and returns true on valid token', async () => {
    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);

    const mockUser = {
      id: 'user-uuid',
      email: 'test@example.com',
    };

    const supabase = makeSupabase({ data: { user: mockUser }, error: null });
    const usersService = makeUsersService({ role: UserRole.Admin });
    const guard = new JwtGuard(reflector, supabase, usersService);

    const req = { headers: { authorization: 'Bearer valid-token' }, user: undefined as { id: string; email: string; role: UserRole } | undefined };
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;

    const result = await guard.canActivate(ctx);
    expect(result).toBe(true);
    expect(usersService.upsertFromAuth).toHaveBeenCalledWith({
      id: 'user-uuid',
      email: 'test@example.com',
    });
    expect(req.user).toMatchObject({
      id: 'user-uuid',
      email: 'test@example.com',
      role: UserRole.Admin,
    });
  });
});

