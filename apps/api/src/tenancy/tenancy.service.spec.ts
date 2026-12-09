import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TenancyService } from './tenancy.service.js';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuthenticatedUser, UserRole } from '../auth/auth.types.js';

const vendorUser: AuthenticatedUser = {
  id: 'user-vendor-1',
  email: 'owner@lilongwegrill.mw',
  role: UserRole.Vendor,
};

const adminUser: AuthenticatedUser = {
  id: 'user-admin-1',
  email: 'admin@umunthuhub.com',
  role: UserRole.Admin,
};

describe('TenancyService', () => {
  let prisma: {
    organization: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
    };
    tenant: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    branch: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    tenantMembership: {
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
    };
  };
  let service: TenancyService;

  beforeEach(() => {
    prisma = {
      organization: {
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      tenant: {
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      branch: {
        create: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
      },
      tenantMembership: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        upsert: vi.fn(),
      },
    };
    service = new TenancyService(prisma as unknown as PrismaService);
  });

  it('creates an organization with MWK and en defaults', async () => {
    prisma.organization.create.mockResolvedValue({
      id: 'org-1',
      name: 'Lilongwe Grill Group',
      slug: 'lilongwe-grill-group',
      currency: 'MWK',
      locale: 'en',
    });

    const org = await service.createOrganization({
      name: 'Lilongwe Grill Group',
      slug: 'lilongwe-grill-group',
      ownerEmail: 'owner@lilongwegrill.mw',
    });

    expect(prisma.organization.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          country: 'MW',
          currency: 'MWK',
          locale: 'en',
        }),
      }),
    );
    expect(org.currency).toBe('MWK');
  });

  it('creates a tenant and grants active membership to creator', async () => {
    prisma.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      currency: 'MWK',
      locale: 'en',
    });
    prisma.tenant.create.mockResolvedValue({
      id: 'tenant-1',
      organizationId: 'org-1',
      name: 'Lilongwe Grill',
      slug: 'lilongwe-grill',
      currency: 'MWK',
      locale: 'en',
    });

    const tenant = await service.createTenant(
      {
        organizationId: 'org-1',
        name: 'Lilongwe Grill',
        slug: 'lilongwe-grill',
      },
      vendorUser,
    );

    expect(tenant.id).toBe('tenant-1');
    expect(prisma.tenantMembership.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          userId: vendorUser.id,
          tenantId: 'tenant-1',
          role: 'owner',
        }),
      }),
    );
  });

  it('denies cross-tenant branch access for non-members', async () => {
    prisma.tenantMembership.findUnique.mockResolvedValue(null);

    await expect(
      service.listBranches('tenant-other', vendorUser),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows platform admin to list branches of any tenant', async () => {
    prisma.branch.findMany.mockResolvedValue([{ id: 'branch-1', name: 'Area 3' }]);

    const branches = await service.listBranches('tenant-1', adminUser);
    expect(branches).toHaveLength(1);
    expect(prisma.tenantMembership.findUnique).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when updating a branch outside the tenant', async () => {
    prisma.tenantMembership.findUnique.mockResolvedValue({ isActive: true });
    prisma.branch.findFirst.mockResolvedValue(null);

    await expect(
      service.updateBranch('tenant-1', 'branch-other', { name: 'X' }, vendorUser),
    ).rejects.toThrow(NotFoundException);
  });
});

