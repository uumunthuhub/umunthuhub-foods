import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { securityHeadersMiddleware } from './security-headers.middleware.js';
import { EntitlementGuard } from '../subscriptions/entitlement.guard.js';

describe('Security & Tenant Isolation Verification', () => {
  it('applies defensive security headers and strips X-Powered-By', () => {
    const headers: Record<string, string> = {};
    const removed: string[] = [];
    const next = vi.fn();

    const res = {
      setHeader: (k: string, v: string) => {
        headers[k] = v;
      },
      removeHeader: (k: string) => {
        removed.push(k);
      },
    };

    securityHeadersMiddleware({} as never, res as never, next);

    expect(removed).toContain('X-Powered-By');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Permissions-Policy']).toContain('camera=()');
    expect(next).toHaveBeenCalledOnce();
  });

  it('fails closed in EntitlementGuard when tenant context is missing', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue('whiteLabel'),
    } as unknown as Reflector;
    const subscriptions = {
      assertEntitlement: vi.fn(),
    };
    const tenantContext = {
      getTenantId: vi.fn().mockReturnValue(undefined),
    };

    const guard = new EntitlementGuard(
      reflector,
      subscriptions as never,
      tenantContext as never,
    );

    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
    };

    await expect(guard.canActivate(ctx as never)).rejects.toThrow(
      ForbiddenException,
    );
    expect(subscriptions.assertEntitlement).not.toHaveBeenCalled();
  });
});
