import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuthenticatedUser, UserRole } from '../auth/auth.types.js';
import {
  CreateBranchDto,
  CreateOrganizationDto,
  CreateTenantDto,
  UpdateBranchDto,
  UpdateTenantDto,
  UpsertMembershipDto,
} from './dto/tenancy.dto.js';

@Injectable()
export class TenancyService {
  constructor(private readonly prisma: PrismaService) {}

  async createOrganization(dto: CreateOrganizationDto) {
    try {
      return await this.prisma.organization.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          legalName: dto.legalName,
          taxId: dto.taxId,
          ownerEmail: dto.ownerEmail,
          businessType: dto.businessType ?? 'restaurant',
          country: dto.country ?? 'MW',
          currency: dto.currency ?? 'MWK',
          locale: dto.locale ?? 'en',
        },
      });
    } catch {
      throw new ConflictException(
        `Organization with slug "${dto.slug}" already exists`,
      );
    }
  }

  async listOrganizations(user: AuthenticatedUser) {
    if (user.role === UserRole.Admin) {
      return this.prisma.organization.findMany({
        orderBy: { createdAt: 'desc' },
      });
    }

    return this.prisma.organization.findMany({
      where: {
        OR: [
          { ownerEmail: user.email },
          {
            tenants: {
              some: {
                memberships: {
                  some: { userId: user.id, isActive: true },
                },
              },
            },
          },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOrganizationById(id: string, user: AuthenticatedUser) {
    const org = await this.prisma.organization.findUnique({
      where: { id },
      include: { tenants: true },
    });
    if (!org) {
      throw new NotFoundException(`Organization ${id} not found`);
    }

    if (user.role !== UserRole.Admin && org.ownerEmail !== user.email) {
      const membership = await this.prisma.tenantMembership.findFirst({
        where: {
          userId: user.id,
          isActive: true,
          tenant: { organizationId: id },
        },
      });
      if (!membership) {
        throw new ForbiddenException('Access denied to this organization');
      }
    }

    return org;
  }

  async createTenant(dto: CreateTenantDto, actor: AuthenticatedUser) {
    const org = await this.prisma.organization.findUnique({
      where: { id: dto.organizationId },
    });
    if (!org) {
      throw new NotFoundException(
        `Organization ${dto.organizationId} not found`,
      );
    }

    try {
      const tenant = await this.prisma.tenant.create({
        data: {
          organizationId: dto.organizationId,
          name: dto.name,
          slug: dto.slug,
          customDomain: dto.customDomain,
          currency: dto.currency ?? org.currency,
          locale: dto.locale ?? org.locale,
          taxRate: dto.taxRate ?? 0,
          branding: (dto.branding ?? {}) as unknown as Prisma.InputJsonValue,
        },
      });

      await this.prisma.tenantMembership.upsert({
        where: {
          userId_tenantId: {
            userId: actor.id,
            tenantId: tenant.id,
          },
        },
        update: { isActive: true },
        create: {
          userId: actor.id,
          tenantId: tenant.id,
          role: actor.role === UserRole.Admin ? 'admin' : 'owner',
          isActive: true,
        },
      });

      return tenant;
    } catch {
      throw new ConflictException(
        `Tenant with slug "${dto.slug}" or customDomain already exists`,
      );
    }
  }

  async listTenants(user: AuthenticatedUser) {
    if (user.role === UserRole.Admin) {
      return this.prisma.tenant.findMany({
        orderBy: { createdAt: 'desc' },
      });
    }

    return this.prisma.tenant.findMany({
      where: {
        memberships: {
          some: { userId: user.id, isActive: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getTenantById(tenantId: string, user: AuthenticatedUser) {
    await this.assertTenantAccess(tenantId, user);
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: { branches: true },
    });
    if (!tenant) {
      throw new NotFoundException(`Tenant ${tenantId} not found`);
    }
    return tenant;
  }

  async updateTenant(
    tenantId: string,
    dto: UpdateTenantDto,
    user: AuthenticatedUser,
  ) {
    await this.assertTenantAccess(tenantId, user);
    try {
      return await this.prisma.tenant.update({
        where: { id: tenantId },
        data: {
          ...(dto.name !== undefined && { name: dto.name }),
          ...(dto.customDomain !== undefined && {
            customDomain: dto.customDomain,
          }),
          ...(dto.currency !== undefined && { currency: dto.currency }),
          ...(dto.locale !== undefined && { locale: dto.locale }),
          ...(dto.taxRate !== undefined && { taxRate: dto.taxRate }),
          ...(dto.branding !== undefined && {
            branding: dto.branding as unknown as Prisma.InputJsonValue,
          }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        },
      });
    } catch {
      throw new NotFoundException(`Tenant ${tenantId} not found`);
    }
  }

  async createBranch(
    tenantId: string,
    dto: CreateBranchDto,
    user: AuthenticatedUser,
  ) {
    await this.assertTenantAccess(tenantId, user);
    return this.prisma.branch.create({
      data: {
        tenantId,
        name: dto.name,
        address: dto.address,
        city: dto.city,
        phone: dto.phone,
        operatingHours: (dto.operatingHours ??
          {}) as unknown as Prisma.InputJsonValue,
        deliveryRadiusKm: dto.deliveryRadiusKm ?? 10,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async listBranches(tenantId: string, user: AuthenticatedUser) {
    await this.assertTenantAccess(tenantId, user);
    return this.prisma.branch.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async updateBranch(
    tenantId: string,
    branchId: string,
    dto: UpdateBranchDto,
    user: AuthenticatedUser,
  ) {
    await this.assertTenantAccess(tenantId, user);

    const existing = await this.prisma.branch.findFirst({
      where: { id: branchId, tenantId },
    });
    if (!existing) {
      throw new NotFoundException(
        `Branch ${branchId} not found for tenant ${tenantId}`,
      );
    }

    return this.prisma.branch.update({
      where: { id: branchId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.address !== undefined && { address: dto.address }),
        ...(dto.city !== undefined && { city: dto.city }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.operatingHours !== undefined && {
          operatingHours: dto.operatingHours as unknown as Prisma.InputJsonValue,
        }),
        ...(dto.deliveryRadiusKm !== undefined && {
          deliveryRadiusKm: dto.deliveryRadiusKm,
        }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async upsertMembership(
    tenantId: string,
    dto: UpsertMembershipDto,
    actor: AuthenticatedUser,
  ) {
    await this.assertTenantAccess(tenantId, actor);

    if (dto.role === 'admin' && actor.role !== UserRole.Admin) {
      throw new ForbiddenException('Only platform admins can assign admin role');
    }

    return this.prisma.tenantMembership.upsert({
      where: {
        userId_tenantId: {
          userId: dto.userId,
          tenantId,
        },
      },
      update: {
        role: dto.role,
        branchId: dto.branchId ?? null,
        isActive: true,
      },
      create: {
        userId: dto.userId,
        tenantId,
        role: dto.role,
        branchId: dto.branchId ?? null,
        isActive: true,
      },
    });
  }

  async listMemberships(tenantId: string, actor: AuthenticatedUser) {
    await this.assertTenantAccess(tenantId, actor);
    return this.prisma.tenantMembership.findMany({
      where: { tenantId },
      include: {
        user: {
          select: { id: true, email: true, fullName: true, role: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async deactivateMembership(
    tenantId: string,
    userId: string,
    actor: AuthenticatedUser,
  ) {
    await this.assertTenantAccess(tenantId, actor);

    const existing = await this.prisma.tenantMembership.findUnique({
      where: {
        userId_tenantId: { userId, tenantId },
      },
    });
    if (!existing) {
      throw new NotFoundException(
        `Membership for user ${userId} in tenant ${tenantId} not found`,
      );
    }

    return this.prisma.tenantMembership.update({
      where: {
        userId_tenantId: { userId, tenantId },
      },
      data: { isActive: false },
    });
  }

  private async assertTenantAccess(
    tenantId: string,
    user: AuthenticatedUser,
  ): Promise<void> {
    if (user.role === UserRole.Admin) return;

    const membership = await this.prisma.tenantMembership.findUnique({
      where: {
        userId_tenantId: {
          userId: user.id,
          tenantId,
        },
      },
    });

    if (!membership || !membership.isActive) {
      throw new ForbiddenException(
        `Access denied for tenant ${tenantId}`,
      );
    }
  }
}

