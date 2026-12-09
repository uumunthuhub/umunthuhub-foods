import { describe, it, expect, vi } from "vitest";
import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PermissionsGuard } from "./permissions.guard.js";
import { PrismaService } from "../../common/prisma/prisma.service.js";
import {
  Permission,
  resolvePermissionsForRole,
  TenantRole,
} from "../permissions.js";
import { UserRole } from "../auth.types.js";

function createExecutionContext(
  request: Record<string, unknown>,
): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe("PermissionsGuard", () => {
  it("limits risk review access to tenant owners and managers", () => {
    expect(resolvePermissionsForRole(TenantRole.Owner)).toContain(
      Permission.RiskReview,
    );
    expect(resolvePermissionsForRole(TenantRole.Manager)).toContain(
      Permission.RiskReview,
    );
    expect(resolvePermissionsForRole(TenantRole.KitchenStaff)).not.toContain(
      Permission.RiskReview,
    );
    expect(resolvePermissionsForRole(UserRole.Customer)).not.toContain(
      Permission.RiskReview,
    );
  });

  it("allows access when no permissions are required", async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const prisma = {} as PrismaService;
    const guard = new PermissionsGuard(reflector, prisma);

    const allowed = await guard.canActivate(
      createExecutionContext({ headers: {} }),
    );
    expect(allowed).toBe(true);
  });

  it("allows platform admins regardless of tenant membership", async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue([Permission.PlatformAdmin]),
    } as unknown as Reflector;
    const prisma = {} as PrismaService;
    const guard = new PermissionsGuard(reflector, prisma);

    const allowed = await guard.canActivate(
      createExecutionContext({
        headers: {},
        user: { id: "a1", email: "admin@umunthuhub.com", role: UserRole.Admin },
      }),
    );
    expect(allowed).toBe(true);
  });

  it("denies kitchen_staff from approving refunds in a tenant", async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue([Permission.RefundApprove]),
    } as unknown as Reflector;
    const prisma = {
      tenantMembership: {
        findUnique: vi.fn().mockResolvedValue({
          role: TenantRole.KitchenStaff,
          isActive: true,
        }),
      },
    } as unknown as PrismaService;
    const guard = new PermissionsGuard(reflector, prisma);

    await expect(
      guard.canActivate(
        createExecutionContext({
          headers: { "x-tenant-id": "tenant-1" },
          user: { id: "u1", email: "chef@grill.mw", role: UserRole.Vendor },
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it("allows tenant owner to approve refunds", async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue([Permission.RefundApprove]),
    } as unknown as Reflector;
    const prisma = {
      tenantMembership: {
        findUnique: vi.fn().mockResolvedValue({
          role: TenantRole.Owner,
          isActive: true,
        }),
      },
    } as unknown as PrismaService;
    const guard = new PermissionsGuard(reflector, prisma);

    const allowed = await guard.canActivate(
      createExecutionContext({
        headers: { "x-tenant-id": "tenant-1" },
        user: { id: "u1", email: "owner@grill.mw", role: UserRole.Vendor },
      }),
    );
    expect(allowed).toBe(true);
  });

  it("denies access when user has no membership in the target tenant", async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue([Permission.MenuWrite]),
    } as unknown as Reflector;
    const prisma = {
      tenantMembership: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService;
    const guard = new PermissionsGuard(reflector, prisma);

    await expect(
      guard.canActivate(
        createExecutionContext({
          headers: { "x-tenant-id": "tenant-other" },
          user: { id: "u1", email: "owner@grill.mw", role: UserRole.Vendor },
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
