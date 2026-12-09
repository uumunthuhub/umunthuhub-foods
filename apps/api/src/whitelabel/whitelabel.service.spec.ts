import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { REQUIRED_LICENSE_NOTICE, WhiteLabelService } from './whitelabel.service.js';

function createMockPrisma() {
  return {
    tenant: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  };
}

describe('WhiteLabelService', () => {
  let service: WhiteLabelService;
  let prisma: ReturnType<typeof createMockPrisma>;
  const mockAudit = { log: vi.fn() };
  const mockSubscriptions = { assertEntitlement: vi.fn() };

  beforeEach(() => {
    vi.restoreAllMocks();
    prisma = createMockPrisma();
    service = new WhiteLabelService(
      prisma as never,
      mockAudit as never,
      mockSubscriptions as never,
    );
  });

  it('returns merged white-label config with preserved required license notice', async () => {
    prisma.tenant.findUnique.mockResolvedValue({
      id: 'tenant-1',
      name: 'Mulanje Grill',
      slug: 'mulanje-grill',
      customDomain: null,
      locale: 'ny',
      branding: {
        primaryColor: '#112233',
        licenseNotice: 'Attempted overwrite',
      },
    });

    const config = await service.getWhiteLabelConfig('tenant-1');
    expect(config.subdomain).toBe('mulanje-grill.umunthuhub.com');
    expect(config.defaultLocale).toBe('ny');
    expect(config.branding.primaryColor).toBe('#112233');
    expect(config.licenseNotice).toBe(REQUIRED_LICENSE_NOTICE);
  });

  it('resolves active tenant by custom domain or subdomain host', async () => {
    prisma.tenant.findFirst.mockResolvedValue({
      id: 'tenant-1',
      name: 'Mulanje Grill',
      slug: 'mulanje-grill',
      customDomain: 'order.mulanje.mw',
      locale: 'en',
      branding: {},
    });

    const resolved = await service.resolveByHost('mulanje-grill.umunthuhub.com:443');
    expect(resolved.tenantId).toBe('tenant-1');
    expect(prisma.tenant.findFirst).toHaveBeenCalledWith({
      where: {
        isActive: true,
        OR: [
          { customDomain: 'mulanje-grill.umunthuhub.com' },
          { slug: 'mulanje-grill' },
        ],
      },
    });
  });

  it('throws NotFoundException when resolving unknown host', async () => {
    prisma.tenant.findFirst.mockResolvedValue(null);
    await expect(service.resolveByHost('unknown.example.com')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('enforces whiteLabel entitlement and rejects conflicting custom domains', async () => {
    prisma.tenant.findUnique.mockResolvedValue({
      id: 'tenant-1',
      name: 'Mulanje Grill',
      slug: 'mulanje-grill',
      customDomain: null,
      locale: 'en',
      branding: {},
    });
    mockSubscriptions.assertEntitlement.mockRejectedValue(
      new ForbiddenException('Requires enterprise plan'),
    );

    await expect(
      service.updateWhiteLabelConfig('tenant-1', { customDomain: 'order.mulanje.mw' }),
    ).rejects.toThrow(ForbiddenException);

    mockSubscriptions.assertEntitlement.mockResolvedValue(undefined);
    prisma.tenant.findFirst.mockResolvedValue({ id: 'other-tenant' });

    await expect(
      service.updateWhiteLabelConfig('tenant-1', { customDomain: 'order.mulanje.mw' }),
    ).rejects.toThrow(ConflictException);
  });

  it('updates branding, Chichewa locale, and notification templates while preserving license notice', async () => {
    prisma.tenant.findUnique.mockResolvedValue({
      id: 'tenant-1',
      name: 'Mulanje Grill',
      slug: 'mulanje-grill',
      customDomain: null,
      locale: 'en',
      branding: {},
    });
    mockSubscriptions.assertEntitlement.mockResolvedValue(undefined);
    prisma.tenant.findFirst.mockResolvedValue(null);
    prisma.tenant.update.mockResolvedValue({
      id: 'tenant-1',
      name: 'Mulanje Grill',
      slug: 'mulanje-grill',
      customDomain: 'order.mulanje.mw',
      locale: 'ny',
      branding: {
        primaryColor: '#006c4f',
        fontHeading: 'Outfit',
        notificationTemplates: {
          orderConfirmed: { ny: 'Oda yanu {{orderNumber}} yafika!' },
        },
        licenseNotice: REQUIRED_LICENSE_NOTICE,
      },
    });

    const updated = await service.updateWhiteLabelConfig(
      'tenant-1',
      {
        customDomain: 'ORDER.MULANJE.MW',
        defaultLocale: 'ny',
        branding: { primaryColor: '#006c4f', fontHeading: 'Outfit' },
        notificationTemplates: {
          orderConfirmed: { ny: 'Oda yanu {{orderNumber}} yafika!' },
        },
      },
      'owner-1',
    );

    expect(updated.customDomain).toBe('order.mulanje.mw');
    expect(updated.defaultLocale).toBe('ny');
    expect(updated.licenseNotice).toBe(REQUIRED_LICENSE_NOTICE);
    expect(mockAudit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-1',
        actorId: 'owner-1',
        action: 'tenant.whitelabel_updated',
      }),
    );
  });

  it('returns Chichewa (ny) localization bundle merged with tenant templates', async () => {
    prisma.tenant.findUnique.mockResolvedValue({
      id: 'tenant-1',
      name: 'Mulanje Grill',
      slug: 'mulanje-grill',
      customDomain: null,
      locale: 'ny',
      branding: {
        notificationTemplates: {
          orderConfirmed: { ny: 'Zikomo! Oda yanu {{orderNumber}} yalowa.' },
        },
      },
    });

    const bundle = await service.getLocalizationBundle('ny', 'tenant-1');
    expect(bundle.locale).toBe('ny');
    expect(bundle.translations['welcome']).toBe('Takulandirani');
    expect(bundle.translations['orderConfirmed']).toBe(
      'Zikomo! Oda yanu {{orderNumber}} yalowa.',
    );
    expect(bundle.licenseNotice).toBe(REQUIRED_LICENSE_NOTICE);
  });
});
