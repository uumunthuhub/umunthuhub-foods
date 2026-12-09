import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { SubscriptionsService } from '../subscriptions/subscriptions.service.js';
import type { UpdateWhiteLabelDto } from './whitelabel.dto.js';

export const REQUIRED_LICENSE_NOTICE =
  'Powered by Umunthuhub Foods Platform. All rights reserved.';

export const DEFAULT_LOCALIZATION: Record<'en' | 'ny', Record<string, string>> = {
  en: {
    welcome: 'Welcome',
    placeOrder: 'Place Order',
    checkout: 'Checkout',
    deliveryAddress: 'Delivery Address',
    total: 'Total',
    cashOnDelivery: 'Cash On Delivery',
    airtelMoney: 'Airtel Money',
    tnmMpamba: 'TNM Mpamba',
    orderConfirmed: 'Your order {{orderNumber}} has been confirmed.',
    orderPreparing: 'Kitchen is preparing your order {{orderNumber}}.',
    orderOutForDelivery: 'Rider is on the way with order {{orderNumber}}.',
    orderDelivered: 'Order {{orderNumber}} has been delivered. Enjoy your meal!',
  },
  ny: {
    welcome: 'Takulandirani',
    placeOrder: 'Tumizani Oda',
    checkout: 'Lipirani',
    deliveryAddress: 'Komwe Tikubweretse',
    total: 'Zonse Pamodzi',
    cashOnDelivery: 'Kulipira Pobweretsa',
    airtelMoney: 'Airtel Money',
    tnmMpamba: 'TNM Mpamba',
    orderConfirmed: 'Oda yanu {{orderNumber}} yavomerezedwa.',
    orderPreparing: 'Kukhitchini akukonza oda yanu {{orderNumber}}.',
    orderOutForDelivery: 'Wonyamula ali panjira ndi oda yanu {{orderNumber}}.',
    orderDelivered: 'Oda yanu {{orderNumber}} yafika. Sangalalani ndi chakudya!',
  },
};

@Injectable()
export class WhiteLabelService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(AuditService) private readonly audit?: AuditService,
    @Optional()
    @Inject(SubscriptionsService)
    private readonly subscriptions?: SubscriptionsService,
  ) {}

  private formatConfig(tenant: {
    id: string;
    name: string;
    slug: string;
    customDomain: string | null;
    locale: string;
    branding: unknown;
  }) {
    const raw = (tenant.branding as Record<string, unknown>) ?? {};
    const notificationTemplates =
      (raw['notificationTemplates'] as Record<string, { en?: string; ny?: string }>) ??
      {};
    const supportedLocales = Array.isArray(raw['supportedLocales'])
      ? (raw['supportedLocales'] as string[])
      : ['en', 'ny'];

    return {
      tenantId: tenant.id,
      slug: tenant.slug,
      subdomain: `${tenant.slug}.umunthuhub.com`,
      customDomain: tenant.customDomain,
      defaultLocale: tenant.locale || 'en',
      supportedLocales,
      branding: {
        appName: (raw['appName'] as string) || tenant.name,
        tagline: (raw['tagline'] as string) || '',
        logoUrl: (raw['logoUrl'] as string) || '/umunthuhub-logo.png',
        faviconUrl: (raw['faviconUrl'] as string) || '/favicon.ico',
        primaryColor: (raw['primaryColor'] as string) || '#ab3500',
        secondaryColor: (raw['secondaryColor'] as string) || '#006c4f',
        accentColor: (raw['accentColor'] as string) || '#ff6b35',
        fontHeading: (raw['fontHeading'] as string) || 'Plus Jakarta Sans',
        fontBody: (raw['fontBody'] as string) || 'Inter',
        borderRadius: (raw['borderRadius'] as string) || '16px',
        supportEmail: (raw['supportEmail'] as string) || '',
        supportPhone: (raw['supportPhone'] as string) || '',
      },
      notificationTemplates,
      licenseNotice: REQUIRED_LICENSE_NOTICE,
    };
  }

  async getWhiteLabelConfig(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }
    return this.formatConfig(tenant);
  }

  async resolveByHost(host: string) {
    const normalized = host.trim().toLowerCase().replace(/:\d+$/, '');
    const subdomainMatch = normalized.endsWith('.umunthuhub.com')
      ? normalized.replace(/\.umunthuhub\.com$/, '')
      : null;

    const tenant = await this.prisma.tenant.findFirst({
      where: {
        isActive: true,
        OR: [
          { customDomain: normalized },
          ...(subdomainMatch ? [{ slug: subdomainMatch }] : []),
        ],
      },
    });

    if (!tenant) {
      throw new NotFoundException(`No active tenant configured for host "${normalized}"`);
    }

    return this.formatConfig(tenant);
  }

  async updateWhiteLabelConfig(
    tenantId: string,
    dto: UpdateWhiteLabelDto,
    actorId?: string,
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    if (dto.customDomain) {
      if (this.subscriptions) {
        await this.subscriptions.assertEntitlement(tenantId, 'whiteLabel');
      }

      const normalizedDomain = dto.customDomain.trim().toLowerCase();
      const conflict = await this.prisma.tenant.findFirst({
        where: {
          customDomain: normalizedDomain,
          NOT: { id: tenantId },
        },
      });
      if (conflict) {
        throw new ConflictException(
          `Custom domain "${normalizedDomain}" is already assigned to another tenant`,
        );
      }
    }

    const existingBranding = (tenant.branding as Record<string, unknown>) ?? {};
    const mergedBranding: Record<string, unknown> = {
      ...existingBranding,
      ...(dto.branding ?? {}),
      ...(dto.supportedLocales ? { supportedLocales: dto.supportedLocales } : {}),
      ...(dto.notificationTemplates
        ? {
            notificationTemplates: {
              ...((existingBranding['notificationTemplates'] as Record<string, unknown>) ??
                {}),
              ...dto.notificationTemplates,
            },
          }
        : {}),
      licenseNotice: REQUIRED_LICENSE_NOTICE,
    };

    const updated = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        ...(dto.customDomain !== undefined && {
          customDomain: dto.customDomain.trim().toLowerCase(),
        }),
        ...(dto.defaultLocale !== undefined && { locale: dto.defaultLocale }),
        branding: mergedBranding as Prisma.InputJsonValue,
      },
    });

    await this.audit?.log({
      tenantId,
      actorId,
      action: 'tenant.whitelabel_updated',
      entityType: 'Tenant',
      entityId: tenantId,
      metadata: {
        customDomain: updated.customDomain,
        locale: updated.locale,
      },
    });

    return this.formatConfig(updated);
  }

  async getLocalizationBundle(locale: 'en' | 'ny', tenantId?: string) {
    const base = DEFAULT_LOCALIZATION[locale] ?? DEFAULT_LOCALIZATION.en;
    if (!tenantId) {
      return {
        locale,
        translations: base,
        licenseNotice: REQUIRED_LICENSE_NOTICE,
      };
    }

    const config = await this.getWhiteLabelConfig(tenantId);
    const customNotifications: Record<string, string> = {};
    for (const [key, entry] of Object.entries(config.notificationTemplates)) {
      const val = entry?.[locale] ?? entry?.en;
      if (val) customNotifications[key] = val;
    }

    return {
      locale,
      tenantId,
      translations: {
        ...base,
        ...customNotifications,
      },
      licenseNotice: REQUIRED_LICENSE_NOTICE,
    };
  }
}
