import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './common/config/env.validation.js';
import { SupabaseModule } from './common/supabase/supabase.module.js';
import { PrismaModule } from './common/prisma/prisma.module.js';
import { TenantModule } from './common/tenant/tenant.module.js';
import { HealthModule } from './health/health.module.js';
import { AuthModule } from './auth/auth.module.js';
import { TenancyModule } from './tenancy/tenancy.module.js';
import { UsersModule } from './users/users.module.js';
import { RestaurantsModule } from './restaurants/restaurants.module.js';
import { MenuModule } from './menu/menu.module.js';
import { CustomersModule } from './customers/customers.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { DeliveryZonesModule } from './delivery-zones/delivery-zones.module.js';
import { RidersModule } from './riders/riders.module.js';
import { DeliveriesModule } from './deliveries/deliveries.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { ReportingModule } from './reporting/reporting.module.js';
import { PosModule } from './pos/pos.module.js';
import { KdsModule } from './kds/kds.module.js';
import { InventoryModule } from './inventory/inventory.module.js';
import { PurchasingModule } from './purchasing/purchasing.module.js';
import { MarketingModule } from './marketing/marketing.module.js';
import { EnterpriseModule } from './enterprise/enterprise.module.js';
import { FinancialsModule } from './financials/financials.module.js';
import { AiModule } from './ai/ai.module.js';
import { IntelligenceModule } from './intelligence/intelligence.module.js';
import { AuditModule } from './audit/audit.module.js';
import { SubscriptionsModule } from './subscriptions/subscriptions.module.js';
import { WhiteLabelModule } from './whitelabel/whitelabel.module.js';
import { OpsModule } from './ops/ops.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    SupabaseModule,
    PrismaModule,
    TenantModule,
    AuthModule,
    TenancyModule,
    UsersModule,
    RestaurantsModule,
    MenuModule,
    CustomersModule,
    OrdersModule,
    PaymentsModule,
    DeliveryZonesModule,
    RidersModule,
    DeliveriesModule,
    NotificationsModule,
    ReportingModule,
    PosModule,
    KdsModule,
    InventoryModule,
    PurchasingModule,
    MarketingModule,
    EnterpriseModule,
    FinancialsModule,
    AiModule,
    IntelligenceModule,
    AuditModule,
    SubscriptionsModule,
    WhiteLabelModule,
    OpsModule,
    HealthModule,
  ],
})
export class AppModule {}

