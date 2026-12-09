import type { MenuItem, Order, OrderStatus, PaymentStatusType, Tenant } from './index';

export interface ApiRestaurant {
  id: string;
  tenantId?: string | null;
  name: string;
  description: string | null;
  logoUrl: string | null;
  address: string | null;
  city?: string | null;
  phone?: string | null;
  cuisine?: string | null;
  ownerId: string | null;
  approvalStatus?: string;
  isActive: boolean;
  isOpen?: boolean;
  minOrder?: number;
  deliveryFee?: number;
  prepTimeAvg?: number;
  createdAt: string;
}

export interface ApiMenuItem {
  id: string;
  tenantId: string | null;
  categoryId: string;
  restaurantId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  customizations: Array<{
    name: string;
    options: Array<{ name: string; price: number }>;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ApiMenuCategory {
  id: string;
  tenantId: string | null;
  restaurantId: string;
  name: string;
  sortOrder: number;
  items: ApiMenuItem[];
}

export interface ApiOrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  selectedOptions: Array<{ name: string; value: string; price: number }>;
}

export interface ApiOrder {
  id: string;
  tenantId: string;
  restaurantId: string;
  customerId: string;
  branchId: string | null;
  status: string;
  subtotal: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  deliveryAddress: Record<string, unknown>;
  notes: string | null;
  estimatedReadyAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  items: ApiOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ApiAuthSession {
  user: {
    id: string;
    email: string;
    role: string;
    fullName?: string | null;
    phone?: string | null;
  };
  session: {
    accessToken: string;
    refreshToken: string;
    expiresIn?: number;
    expiresAt?: number;
  } | null;
}

export interface ApiCustomerProfile {
  id: string;
  userId: string;
  preferredLocale: string;
  dietaryFlags: string[];
  defaultAddressId: string | null;
}

export interface ApiAddress {
  id: string;
  profileId: string;
  label: string;
  recipientName: string | null;
  phone: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  country: string;
  isDefault: boolean;
}

export interface ApiAuditEvent {
  id: string;
  tenantId: string | null;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ApiPaymentTransaction {
  id: string;
  tenantId: string;
  orderId: string;
  provider: string;
  method: string;
  status: PaymentStatusType;
  amount: number;
  currency: string;
  idempotencyKey: string | null;
  externalRef: string | null;
  collectedByRiderId: string | null;
  collectedAt: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ApiPaychanguCheckoutResponse {
  paymentUrl: string;
  transactionId: string;
  txRef: string;
}

export interface ApiPaymentRefund {
  id: string;
  tenantId: string;
  transactionId: string;
  amount: number;
  currency: string;
  reason: string;
  status: 'pending_approval' | 'processing' | 'succeeded' | 'rejected' | 'failed';
  requestedBy: string;
  approvedBy: string | null;
  providerRef: string | null;
  idempotencyKey: string | null;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiReconciliationSummary {
  tenantId: string;
  currency: string;
  grossCaptured: number;
  totalRefunded: number;
  netSettled: number;
  codPending: number;
  codCollected: number;
  paychanguCaptured: number;
  pendingRefundsCount: number;
  totalTransactions: number;
  recentLedgerEntries: Array<{
    id: string;
    tenantId: string;
    transactionId: string;
    entryType: string;
    amount: number;
    currency: string;
    actorId: string | null;
    note: string | null;
    createdAt: string;
  }>;
}

export interface ApiDeliveryZone {
  id: string;
  tenantId: string;
  branchId: string | null;
  name: string;
  cities: string[];
  feeType: 'flat' | 'distance';
  flatFee: number;
  baseFee: number;
  perKmFee: number;
  minOrder: number;
  maxDistanceKm: number;
  estimatedMinutes: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApiServiceabilityResult {
  serviceable: boolean;
  feeSource: 'delivery_zone' | 'restaurant_default';
  zoneId?: string;
  zoneName?: string;
  deliveryFee: number;
  minOrder: number;
  estimatedMinutes?: number;
  reason?: string;
}

export interface ApiRiderProfile {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  vehicleType: 'bicycle' | 'motorcycle' | 'car' | 'van';
  vehiclePlate: string | null;
  nationalId: string | null;
  licenseNumber: string | null;
  documents: Array<{ type: string; url: string }>;
  verificationStatus: 'pending' | 'approved' | 'rejected' | 'suspended';
  rejectionReason: string | null;
  availabilityStatus: 'offline' | 'available' | 'on_delivery';
  currentLatitude: number | null;
  currentLongitude: number | null;
  rating: number;
  totalDeliveries: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApiRiderShift {
  id: string;
  riderId: string;
  startedAt: string;
  endedAt: string | null;
  status: 'active' | 'completed';
  deliveriesCompleted: number;
  earningsTotal: number;
  currency: string;
  notes: string | null;
}

export interface ApiRiderEarningsSummary {
  riderId: string;
  currency: string;
  totalEarnings: number;
  totalDeliveries: number;
  shiftsCount: number;
  shifts: ApiRiderShift[];
}

export interface ApiDeliveryJob {
  id: string;
  tenantId: string;
  orderId: string;
  riderId: string | null;
  status: string;
  payoutAmount: number;
  currency: string;
  offerExpiresAt: string | null;
  acceptedAt: string | null;
  pickedUpAt: string | null;
  completedAt: string | null;
  dropoffPhotoUrl: string | null;
  deliveryNotes: string | null;
  lastLatitude: number | null;
  lastLongitude: number | null;
  lastLocationAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiOrderTracking {
  orderId: string;
  orderStatus: string;
  job: {
    id: string;
    status: string;
    lastLatitude: number | null;
    lastLongitude: number | null;
    lastLocationAt: string | null;
    acceptedAt: string | null;
    pickedUpAt: string | null;
    completedAt: string | null;
    dropoffPhotoUrl: string | null;
    rider: {
      id: string;
      fullName: string;
      phone: string;
      vehicleType: string;
      vehiclePlate: string | null;
      rating: number;
    } | null;
  } | null;
}

export interface ApiNotificationLog {
  id: string;
  tenantId: string | null;
  recipientId: string | null;
  recipientAddress: string | null;
  channel: 'push' | 'email' | 'sms' | 'whatsapp';
  templateKey: string;
  subject: string | null;
  body: string;
  status: 'queued' | 'sent' | 'failed' | 'skipped';
  provider: string;
  attempts: number;
  errorMessage: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface ApiOperationalReport {
  tenantId: string;
  currency: string;
  period: { from: string | null; to: string | null };
  orders: {
    totalOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    activeOrders: number;
    grossOrderValue: number;
    averageOrderValue: number;
  };
  deliveries: {
    totalJobs: number;
    completedJobs: number;
    declinedJobs: number;
    totalPayouts: number;
  };
  payments: {
    capturedAmount: number;
    codPendingAmount: number;
    refundedAmount: number;
    netRevenue: number;
  };
}

export interface ApiWebhookSubscription {
  id: string;
  tenantId: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApiWebhookDeliveryLog {
  id: string;
  tenantId: string;
  subscriptionId: string;
  event: string;
  payload: Record<string, unknown>;
  responseStatus: number | null;
  status: 'pending' | 'delivered' | 'failed';
  attempts: number;
  errorMessage: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export interface ApiPosShift {
  id: string;
  tenantId: string;
  branchId: string | null;
  cashierId: string;
  status: 'open' | 'closed';
  openingFloat: number;
  expectedCash: number;
  countedCash: number | null;
  variance: number | null;
  cardTotal: number;
  mobileMoneyTotal: number;
  ordersCount: number;
  currency: string;
  openedAt: string;
  closedAt: string | null;
  notes: string | null;
}

export interface ApiPosReceipt {
  receiptNumber: string;
  orderId: string;
  tenantId: string;
  orderType: string;
  tableNumber: string | null;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }>;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  paymentMethod: string;
  issuedAt: string;
}

export interface ApiKdsTicket {
  id: string;
  tenantId: string;
  branchId: string | null;
  orderId: string;
  station: string;
  status: 'queued' | 'in_progress' | 'ready' | 'bumped' | 'cancelled';
  priority: number;
  items: Array<Record<string, unknown>>;
  notes: string | null;
  startedAt: string | null;
  readyAt: string | null;
  bumpedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiIngredient {
  id: string;
  tenantId: string;
  branchId: string | null;
  name: string;
  sku: string | null;
  unit: 'kg' | 'g' | 'l' | 'ml' | 'pcs' | 'box';
  currentStock: number;
  reorderThreshold: number;
  unitCost: number;
  currency: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApiStockMovement {
  id: string;
  tenantId: string;
  ingredientId: string;
  type: string;
  quantityDelta: number;
  balanceAfter: number;
  reason: string | null;
  actorId: string | null;
  createdAt: string;
}

export interface ApiRecipeItem {
  id: string;
  tenantId: string;
  menuItemId: string;
  ingredientId: string;
  quantityPerUnit: number;
  modifierName: string | null;
  ingredient?: ApiIngredient;
}

export interface ApiIngredientBatch {
  id: string;
  tenantId: string;
  ingredientId: string;
  batchCode: string;
  quantity: number;
  remaining: number;
  expiresAt: string | null;
  receivedAt: string;
  ingredient?: ApiIngredient;
}

export interface ApiSupplier {
  id: string;
  tenantId: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  paymentTerms: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface ApiPurchaseOrder {
  id: string;
  tenantId: string;
  branchId: string | null;
  supplierId: string;
  status: 'draft' | 'ordered' | 'partially_received' | 'received' | 'cancelled';
  totalCost: number;
  currency: string;
  expectedAt: string | null;
  receivedAt: string | null;
  notes: string | null;
  items: Array<{
    id: string;
    ingredientId: string;
    quantityOrdered: number;
    quantityReceived: number;
    unitCost: number;
  }>;
  supplier?: ApiSupplier;
  createdAt: string;
}

export interface ApiInventoryValuation {
  tenantId: string;
  currency: string;
  totalIngredients: number;
  lowStockCount: number;
  totalValuation: number;
  items: Array<{
    ingredientId: string;
    name: string;
    sku: string | null;
    unit: string;
    currentStock: number;
    reorderThreshold: number;
    isLowStock: boolean;
    unitCost: number;
    totalValue: number;
  }>;
}

export interface ApiPromotion {
  id: string;
  tenantId: string;
  code: string;
  description: string | null;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrder: number;
  maxDiscount: number | null;
  usageCount: number;
  usageLimit: number;
  targetSegment: string;
  expiresAt: string | null;
  isActive: boolean;
}

export interface ApiLoyaltyAccount {
  id: string;
  tenantId: string;
  userId: string;
  pointsBalance: number;
  lifetimePoints: number;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  referralCode: string;
  referredByCode: string | null;
}

export interface ApiAbandonedCart {
  id: string;
  tenantId: string;
  userId: string;
  items: Array<Record<string, unknown>>;
  subtotal: number;
  currency: string;
  recoveryStatus: 'open' | 'reminded' | 'recovered';
  lastActivityAt: string;
  remindedAt: string | null;
}

export interface ApiStockTransfer {
  id: string;
  tenantId: string;
  fromBranchId: string;
  toBranchId: string;
  ingredientId: string;
  quantity: number;
  status: 'requested' | 'in_transit' | 'completed' | 'cancelled';
  notes: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface ApiBranchComparisonReport {
  tenantId: string;
  branchesCount: number;
  branches: Array<{
    branchId: string;
    branchName: string;
    city: string | null;
    isActive: boolean;
    ordersCount: number;
    completedOrdersCount: number;
    grossRevenue: number;
    lowStockIngredientsCount: number;
  }>;
}

export interface ApiFinancialPnlReport {
  tenantId: string;
  currency: string;
  period: { from: string | null; to: string | null };
  taxRate: number;
  commissionRate: number;
  grossSales: number;
  refundsTotal: number;
  netSales: number;
  taxCollected: number;
  platformCommission: number;
  riderPayouts: number;
  netRestaurantSettlement: number;
  cogs: number;
  cogsIsEstimated: boolean;
  estimatedNetProfit: number;
  costDataNote: string;
}

export interface ApiSettlement {
  id: string;
  tenantId: string;
  periodStart: string;
  periodEnd: string;
  grossSales: number;
  commissionRate: number;
  commissionAmount: number;
  riderPayouts: number;
  refundsTotal: number;
  taxCollected: number;
  netSettlement: number;
  currency: string;
  status: 'pending' | 'approved' | 'paid';
  paidAt: string | null;
  reference: string | null;
  createdAt: string;
}

export interface ApiAiCompletionResponse {
  text: string;
  structured?: Record<string, unknown> | unknown[] | null;
  provider: string;
  model: string;
  promptKey: string;
  promptVersion: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  isFallback: boolean;
  latencyMs: number;
}

export interface ApiAiUsageSummary {
  tenantId: string;
  requestsCount: number;
  fallbackCount: number;
  totalTokens: number;
  totalCostUsd: number;
}

export interface ApiClientConfig {
  baseUrl: string;
  getToken?: () => string | null | undefined;
  getTenantId?: () => string | null | undefined;
}

export class UmunthuhubApiClient {
  private readonly baseUrl: string;
  private readonly getToken?: () => string | null | undefined;
  private readonly getTenantId?: () => string | null | undefined;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.getToken = config.getToken;
    this.getTenantId = config.getTenantId;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }
    const token = this.getToken?.();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    const tenantId = this.getTenantId?.();
    if (tenantId) {
      headers.set('x-tenant-id', tenantId);
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`API ${res.status} ${res.statusText}: ${text}`);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    return (await res.json()) as T;
  }

  // ── Auth ───────────────────────────────────────────────────────────────────
  login(email: string, password: string) {
    return this.request<ApiAuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  register(payload: { email: string; password: string; fullName?: string; phone?: string }) {
    return this.request<ApiAuthSession>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getMe() {
    return this.request<ApiAuthSession['user']>('/auth/me');
  }

  // ── Restaurants & Menus ────────────────────────────────────────────────────
  getPublicServiceableRestaurants(city?: string) {
    const query = city ? `?city=${encodeURIComponent(city)}` : '';
    return this.request<ApiRestaurant[]>(`/restaurants/public/serviceable${query}`);
  }

  getAllRestaurants() {
    return this.request<ApiRestaurant[]>('/restaurants');
  }

  setRestaurantServiceability(restaurantId: string, isOpen: boolean) {
    return this.request<ApiRestaurant>(`/restaurants/${restaurantId}/serviceability`, {
      method: 'PATCH',
      body: JSON.stringify({ isOpen }),
    });
  }

  updateRestaurantApproval(
    restaurantId: string,
    payload: { approvalStatus: 'approved' | 'rejected' | 'suspended'; isActive?: boolean; reason?: string },
  ) {
    return this.request<ApiRestaurant>(`/restaurants/${restaurantId}/approval`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  getRestaurantMenu(restaurantId: string) {
    return this.request<ApiMenuCategory[]>(`/restaurants/${restaurantId}/menu`);
  }

  createMenuItem(
    restaurantId: string,
    payload: {
      categoryId: string;
      name: string;
      description?: string;
      price: number;
      imageUrl?: string | null;
      isAvailable?: boolean;
    },
  ) {
    return this.request<ApiMenuItem>(`/restaurants/${restaurantId}/menu/items`, {
      method: 'POST',
      body: JSON.stringify({ ...payload, restaurantId }),
    });
  }

  updateMenuItem(itemId: string, payload: Partial<{ name: string; description: string; price: number; isAvailable: boolean }>) {
    return this.request<ApiMenuItem>(`/restaurants/menu/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  setMenuItemAvailability(itemId: string, isAvailable: boolean) {
    return this.request<ApiMenuItem>(`/restaurants/menu/items/${itemId}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable }),
    });
  }

  // ── Customers & Addresses ──────────────────────────────────────────────────
  getCustomerProfile() {
    return this.request<ApiCustomerProfile>('/customers/me/profile');
  }

  listAddresses() {
    return this.request<ApiAddress[]>('/customers/me/addresses');
  }

  createAddress(payload: {
    label?: string;
    addressLine1: string;
    city: string;
    country?: string;
    isDefault?: boolean;
  }) {
    return this.request<ApiAddress>('/customers/me/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // ── Orders ─────────────────────────────────────────────────────────────────
  createOrder(payload: {
    restaurantId: string;
    branchId?: string;
    items: Array<{
      menuItemId: string;
      quantity: number;
      selectedOptions?: Array<{ name: string; value: string; price: number }>;
    }>;
    deliveryAddress: Record<string, unknown>;
    notes?: string;
  }) {
    return this.request<ApiOrder>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listMyOrders() {
    return this.request<ApiOrder[]>('/orders/mine');
  }

  listTenantOrders() {
    return this.request<ApiOrder[]>('/orders');
  }

  updateOrderStatus(orderId: string, status: OrderStatus | string, cancelReason?: string) {
    return this.request<ApiOrder>(`/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, cancelReason }),
    });
  }

  cancelOrder(orderId: string, reason?: string) {
    return this.request<ApiOrder>(`/orders/${orderId}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  }

  getOrder(orderId: string) {
    return this.request<ApiOrder>(`/orders/${orderId}`);
  }

  // ── Payments (COD & Paychangu) ─────────────────────────────────────────────
  initiateCodPayment(orderId: string, payload: { idempotencyKey?: string; note?: string } = {}) {
    return this.request<ApiPaymentTransaction>(`/orders/${orderId}/payment/cod`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  markCodCollected(
    transactionId: string,
    payload: { amountCollected?: number; note?: string } = {},
  ) {
    return this.request<ApiPaymentTransaction>(`/payments/${transactionId}/cod/collect`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  initiatePaychanguPayment(
    orderId: string,
    payload: {
      returnUrl: string;
      callbackUrl: string;
      idempotencyKey?: string;
      firstName?: string;
      lastName?: string;
    },
  ) {
    return this.request<ApiPaychanguCheckoutResponse>(`/orders/${orderId}/payment/paychangu`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  initiateMobileMoneyPayment(
    orderId: string,
    payload: {
      operator: 'airtel_money' | 'tnm_mpamba';
      phone: string;
      idempotencyKey?: string;
    },
  ) {
    return this.request<ApiPaymentTransaction>(`/orders/${orderId}/payment/mobile-money`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  verifyPayment(transactionId: string) {
    return this.request<ApiPaymentTransaction>(`/payments/${transactionId}/verify`);
  }

  listOrderPayments(orderId: string) {
    return this.request<ApiPaymentTransaction[]>(`/orders/${orderId}/payments`);
  }

  requestRefund(
    transactionId: string,
    payload: { amount?: number; reason: string; idempotencyKey?: string },
  ) {
    return this.request<ApiPaymentRefund>(`/payments/${transactionId}/refunds`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  decideRefund(
    refundId: string,
    payload: { decision: 'approve' | 'reject'; note?: string },
  ) {
    return this.request<ApiPaymentRefund>(`/payments/refunds/${refundId}/decision`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  reconcileRefund(
    refundId: string,
    payload: { outcome: 'succeeded' | 'failed'; providerRef: string; note?: string },
  ) {
    return this.request<ApiPaymentRefund>(`/payments/refunds/${refundId}/reconciliation`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  listRefunds(params?: { status?: string; transactionId?: string }) {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.transactionId) qs.set('transactionId', params.transactionId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<ApiPaymentRefund[]>(`/payments/refunds${suffix}`);
  }

  getReconciliationSummary() {
    return this.request<ApiReconciliationSummary>('/payments/reconciliation');
  }

  // ── Delivery Zones ─────────────────────────────────────────────────────────
  listDeliveryZones() {
    return this.request<ApiDeliveryZone[]>('/delivery-zones');
  }

  checkDeliveryServiceability(payload: {
    restaurantId?: string;
    city?: string;
    area?: string;
    distanceKm?: number;
    subtotal?: number;
  }) {
    return this.request<ApiServiceabilityResult>('/delivery-zones/check', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  createDeliveryZone(payload: {
    name: string;
    branchId?: string;
    cities?: string[];
    feeType?: 'flat' | 'distance';
    flatFee?: number;
    baseFee?: number;
    perKmFee?: number;
    minOrder?: number;
    maxDistanceKm?: number;
    estimatedMinutes?: number;
    isActive?: boolean;
  }) {
    return this.request<ApiDeliveryZone>('/delivery-zones', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  updateDeliveryZone(
    zoneId: string,
    payload: Partial<{
      name: string;
      cities: string[];
      feeType: 'flat' | 'distance';
      flatFee: number;
      baseFee: number;
      perKmFee: number;
      minOrder: number;
      maxDistanceKm: number;
      estimatedMinutes: number;
      isActive: boolean;
    }>,
  ) {
    return this.request<ApiDeliveryZone>(`/delivery-zones/${zoneId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  deleteDeliveryZone(zoneId: string) {
    return this.request<{ deleted: true; id: string }>(`/delivery-zones/${zoneId}`, {
      method: 'DELETE',
    });
  }

  // ── Riders ─────────────────────────────────────────────────────────────────
  registerRider(payload: {
    fullName: string;
    phone: string;
    vehicleType: 'bicycle' | 'motorcycle' | 'car' | 'van';
    vehiclePlate?: string;
    nationalId?: string;
    licenseNumber?: string;
    documents?: Array<{ type: string; url: string }>;
  }) {
    return this.request<ApiRiderProfile>('/riders/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getMyRiderProfile() {
    return this.request<ApiRiderProfile>('/riders/me');
  }

  setRiderAvailability(payload: {
    availabilityStatus: 'offline' | 'available' | 'on_delivery';
    currentLatitude?: number;
    currentLongitude?: number;
  }) {
    return this.request<ApiRiderProfile>('/riders/me/availability', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  startRiderShift(notes?: string) {
    return this.request<ApiRiderShift>('/riders/me/shifts/start', {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  }

  endRiderShift(shiftId: string, notes?: string) {
    return this.request<ApiRiderShift>(`/riders/me/shifts/${shiftId}/end`, {
      method: 'PATCH',
      body: JSON.stringify({ notes }),
    });
  }

  getRiderEarnings() {
    return this.request<ApiRiderEarningsSummary>('/riders/me/earnings');
  }

  listRiders(params?: { verificationStatus?: string; availabilityStatus?: string }) {
    const qs = new URLSearchParams();
    if (params?.verificationStatus) qs.set('verificationStatus', params.verificationStatus);
    if (params?.availabilityStatus) qs.set('availabilityStatus', params.availabilityStatus);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<ApiRiderProfile[]>(`/riders${suffix}`);
  }

  verifyRider(
    riderId: string,
    payload: { verificationStatus: 'approved' | 'rejected' | 'suspended'; rejectionReason?: string },
  ) {
    return this.request<ApiRiderProfile>(`/riders/${riderId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  // ── Deliveries & Live Tracking ─────────────────────────────────────────────
  assignDeliveryJob(payload: {
    orderId: string;
    riderId?: string;
    payoutAmount?: number;
    offerTtlSeconds?: number;
    deliveryNotes?: string;
  }) {
    return this.request<ApiDeliveryJob>('/deliveries/assign', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listMyDeliveryJobs() {
    return this.request<ApiDeliveryJob[]>('/deliveries/mine');
  }

  acceptDeliveryJob(jobId: string) {
    return this.request<ApiDeliveryJob>(`/deliveries/${jobId}/accept`, {
      method: 'POST',
    });
  }

  declineDeliveryJob(jobId: string) {
    return this.request<ApiDeliveryJob>(`/deliveries/${jobId}/decline`, {
      method: 'POST',
    });
  }

  updateDeliveryJobStatus(
    jobId: string,
    payload: {
      status: 'at_pickup' | 'picked_up' | 'at_dropoff' | 'completed';
      dropoffPhotoUrl?: string;
      deliveryNotes?: string;
    },
  ) {
    return this.request<ApiDeliveryJob>(`/deliveries/${jobId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  updateDeliveryLocation(jobId: string, latitude: number, longitude: number) {
    return this.request<ApiDeliveryJob>(`/deliveries/${jobId}/location`, {
      method: 'PATCH',
      body: JSON.stringify({ latitude, longitude }),
    });
  }

  getOrderTracking(orderId: string) {
    return this.request<ApiOrderTracking>(`/deliveries/orders/${orderId}/tracking`);
  }

  // ── Notifications ──────────────────────────────────────────────────────────
  sendNotification(payload: {
    channel: 'push' | 'email' | 'sms' | 'whatsapp';
    templateKey: string;
    recipientId?: string;
    recipientAddress?: string;
    subject?: string;
    body: string;
    metadata?: Record<string, unknown>;
  }) {
    return this.request<ApiNotificationLog>('/notifications/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listNotifications(params?: { channel?: string; status?: string }) {
    const qs = new URLSearchParams();
    if (params?.channel) qs.set('channel', params.channel);
    if (params?.status) qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<ApiNotificationLog[]>(`/notifications${suffix}`);
  }

  retryNotification(id: string) {
    return this.request<ApiNotificationLog>(`/notifications/${id}/retry`, {
      method: 'POST',
    });
  }

  // ── Operational Reporting & Outbound Webhooks ──────────────────────────────
  getOperationalReport(params?: { from?: string; to?: string }) {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<ApiOperationalReport>(`/reports/operations${suffix}`);
  }

  createWebhookSubscription(payload: {
    name: string;
    url: string;
    events: string[];
    secret?: string;
    isActive?: boolean;
  }) {
    return this.request<ApiWebhookSubscription>('/webhooks/subscriptions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listWebhookSubscriptions() {
    return this.request<ApiWebhookSubscription[]>('/webhooks/subscriptions');
  }

  updateWebhookSubscription(
    id: string,
    payload: Partial<{ name: string; url: string; events: string[]; isActive: boolean }>,
  ) {
    return this.request<ApiWebhookSubscription>(`/webhooks/subscriptions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  deleteWebhookSubscription(id: string) {
    return this.request<{ deleted: true; id: string }>(`/webhooks/subscriptions/${id}`, {
      method: 'DELETE',
    });
  }

  dispatchWebhookEvent(event: string, payload: Record<string, unknown>) {
    return this.request<ApiWebhookDeliveryLog[]>('/webhooks/dispatch', {
      method: 'POST',
      body: JSON.stringify({ event, payload }),
    });
  }

  listWebhookDeliveries(subscriptionId?: string) {
    const suffix = subscriptionId
      ? `?subscriptionId=${encodeURIComponent(subscriptionId)}`
      : '';
    return this.request<ApiWebhookDeliveryLog[]>(`/webhooks/deliveries${suffix}`);
  }

  // ── Point of Sale (POS) ────────────────────────────────────────────────────
  openPosShift(payload: { branchId?: string; openingFloat: number; notes?: string }) {
    return this.request<ApiPosShift>('/pos/shifts/open', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getActivePosShift() {
    return this.request<ApiPosShift | null>('/pos/shifts/active');
  }

  closePosShift(shiftId: string, payload: { countedCash: number; notes?: string }) {
    return this.request<ApiPosShift>(`/pos/shifts/${shiftId}/close`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  createPosOrder(payload: {
    restaurantId: string;
    branchId?: string;
    orderType: 'walk_in' | 'collection';
    tableNumber?: string;
    items: Array<{
      menuItemId: string;
      quantity: number;
      selectedOptions?: Array<{ name: string; value: string; price: number }>;
    }>;
    paymentMethod: 'cash' | 'card' | 'mobile_money' | 'paychangu';
    customerName?: string;
    notes?: string;
  }) {
    return this.request<{
      order: ApiOrder;
      transaction: ApiPaymentTransaction;
      receipt: ApiPosReceipt;
    }>('/pos/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getPosReceipt(orderId: string) {
    return this.request<ApiPosReceipt>(`/pos/orders/${orderId}/receipt`);
  }

  // ── Kitchen Display System (KDS) ───────────────────────────────────────────
  routeOrderToKds(payload: {
    orderId: string;
    stations?: Array<{ station: string; itemIds?: string[] }>;
    priority?: number;
    notes?: string;
  }) {
    return this.request<ApiKdsTicket[]>('/kds/tickets/route', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listKdsTickets(params?: { station?: string; status?: string; branchId?: string }) {
    const qs = new URLSearchParams();
    if (params?.station) qs.set('station', params.station);
    if (params?.status) qs.set('status', params.status);
    if (params?.branchId) qs.set('branchId', params.branchId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<ApiKdsTicket[]>(`/kds/tickets${suffix}`);
  }

  updateKdsTicketStatus(
    ticketId: string,
    status: 'in_progress' | 'ready' | 'bumped' | 'cancelled',
  ) {
    return this.request<ApiKdsTicket>(`/kds/tickets/${ticketId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  // ── Ingredient Inventory & Wastage ─────────────────────────────────────────
  createIngredient(payload: {
    name: string;
    sku?: string;
    branchId?: string;
    unit: 'kg' | 'g' | 'l' | 'ml' | 'pcs' | 'box';
    currentStock?: number;
    reorderThreshold?: number;
    unitCost?: number;
  }) {
    return this.request<ApiIngredient>('/inventory/ingredients', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listIngredients(params?: { branchId?: string; lowStockOnly?: boolean }) {
    const qs = new URLSearchParams();
    if (params?.branchId) qs.set('branchId', params.branchId);
    if (params?.lowStockOnly) qs.set('lowStockOnly', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<ApiIngredient[]>(`/inventory/ingredients${suffix}`);
  }

  adjustIngredientStock(
    id: string,
    payload: { quantityDelta: number; type: 'adjustment' | 'restock'; reason?: string },
  ) {
    return this.request<ApiIngredient>(`/inventory/ingredients/${id}/adjust`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  recordIngredientWastage(id: string, payload: { quantity: number; reason: string }) {
    return this.request<ApiIngredient>(`/inventory/ingredients/${id}/wastage`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listStockMovements(ingredientId?: string) {
    const suffix = ingredientId
      ? `?ingredientId=${encodeURIComponent(ingredientId)}`
      : '';
    return this.request<ApiStockMovement[]>(`/inventory/movements${suffix}`);
  }

  upsertRecipeItem(payload: {
    menuItemId: string;
    ingredientId: string;
    quantityPerUnit: number;
    modifierName?: string;
  }) {
    return this.request<ApiRecipeItem>('/inventory/recipes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listRecipeForMenuItem(menuItemId: string) {
    return this.request<ApiRecipeItem[]>(`/inventory/recipes/menu-item/${menuItemId}`);
  }

  deleteRecipeItem(id: string) {
    return this.request<{ deleted: true; id: string }>(`/inventory/recipes/${id}`, {
      method: 'DELETE',
    });
  }

  addIngredientBatch(payload: {
    ingredientId: string;
    batchCode: string;
    quantity: number;
    expiresAt?: string;
  }) {
    return this.request<ApiIngredientBatch>('/inventory/batches', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listExpiringBatches(withinDays = 7) {
    return this.request<ApiIngredientBatch[]>(
      `/inventory/batches/expiring?withinDays=${withinDays}`,
    );
  }

  // ── Suppliers & Purchase Orders ────────────────────────────────────────────
  createSupplier(payload: {
    name: string;
    contactName?: string;
    email?: string;
    phone?: string;
    address?: string;
    paymentTerms?: string;
  }) {
    return this.request<ApiSupplier>('/purchasing/suppliers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listSuppliers() {
    return this.request<ApiSupplier[]>('/purchasing/suppliers');
  }

  createPurchaseOrder(payload: {
    supplierId: string;
    branchId?: string;
    expectedAt?: string;
    notes?: string;
    items: Array<{ ingredientId: string; quantityOrdered: number; unitCost: number }>;
    submitImmediately?: boolean;
  }) {
    return this.request<ApiPurchaseOrder>('/purchasing/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listPurchaseOrders(status?: string) {
    const suffix = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<ApiPurchaseOrder[]>(`/purchasing/orders${suffix}`);
  }

  receivePurchaseOrderGoods(
    poId: string,
    payload: {
      items: Array<{
        itemId: string;
        quantityReceived: number;
        batchCode?: string;
        expiresAt?: string;
      }>;
      notes?: string;
    },
  ) {
    return this.request<ApiPurchaseOrder>(`/purchasing/orders/${poId}/receive`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getInventoryValuationReport() {
    return this.request<ApiInventoryValuation>('/purchasing/valuation');
  }

  // ── Marketing, Loyalty & Promotions ────────────────────────────────────────
  createPromotion(payload: {
    code: string;
    description?: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    minOrder?: number;
    maxDiscount?: number;
    usageLimit?: number;
    targetSegment?: 'all' | 'first_time' | 'vip' | 'churn_risk';
    expiresAt?: string;
  }) {
    return this.request<ApiPromotion>('/marketing/promotions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listPromotions() {
    return this.request<ApiPromotion[]>('/marketing/promotions');
  }

  validatePromoCode(code: string, subtotal: number) {
    return this.request<{
      valid: boolean;
      promotionId: string;
      code: string;
      discount: number;
      finalSubtotal: number;
    }>('/marketing/promotions/validate', {
      method: 'POST',
      body: JSON.stringify({ code, subtotal }),
    });
  }

  getMyLoyaltyAccount() {
    return this.request<ApiLoyaltyAccount>('/marketing/loyalty/me');
  }

  redeemLoyaltyPoints(points: number, description?: string) {
    return this.request<ApiLoyaltyAccount>('/marketing/loyalty/redeem', {
      method: 'POST',
      body: JSON.stringify({ points, description }),
    });
  }

  applyReferralCode(referralCode: string) {
    return this.request<ApiLoyaltyAccount>('/marketing/loyalty/referral', {
      method: 'POST',
      body: JSON.stringify({ referralCode }),
    });
  }

  listAbandonedCarts() {
    return this.request<ApiAbandonedCart[]>('/marketing/abandoned-carts');
  }

  recoverAbandonedCart(cartId: string) {
    return this.request<ApiAbandonedCart>(`/marketing/abandoned-carts/${cartId}/recover`, {
      method: 'POST',
    });
  }

  // ── Multi-Branch & Enterprise Operations ───────────────────────────────────
  upsertBranchMenuOverride(payload: {
    branchId: string;
    menuItemId: string;
    isAvailable: boolean;
    priceOverride?: number;
  }) {
    return this.request<Record<string, unknown>>('/enterprise/branch-menus/override', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getBranchMenu(branchId: string) {
    return this.request<
      Array<ApiMenuItem & { effectivePrice: number; effectiveAvailable: boolean; hasBranchOverride: boolean }>
    >(`/enterprise/branch-menus/${branchId}`);
  }

  createStockTransfer(payload: {
    fromBranchId: string;
    toBranchId: string;
    ingredientId: string;
    quantity: number;
    notes?: string;
  }) {
    return this.request<ApiStockTransfer>('/enterprise/stock-transfers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  completeStockTransfer(transferId: string, notes?: string) {
    return this.request<ApiStockTransfer>(`/enterprise/stock-transfers/${transferId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  }

  getBranchComparisonReport() {
    return this.request<ApiBranchComparisonReport>('/enterprise/reports/branches');
  }

  // ── Financial & Settlement Reporting ───────────────────────────────────────
  getFinancialPnlReport(params?: {
    from?: string;
    to?: string;
    commissionRate?: number;
  }) {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.commissionRate !== undefined) {
      qs.set('commissionRate', String(params.commissionRate));
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<ApiFinancialPnlReport>(`/financials/pnl${suffix}`);
  }

  exportFinancialPnlCsv(params?: {
    from?: string;
    to?: string;
    commissionRate?: number;
  }) {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.commissionRate !== undefined) {
      qs.set('commissionRate', String(params.commissionRate));
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<{ filename: string; contentType: string; csv: string }>(
      `/financials/pnl/export${suffix}`,
    );
  }

  listSettlements() {
    return this.request<ApiSettlement[]>('/financials/settlements');
  }

  createSettlement(payload: {
    periodStart: string;
    periodEnd: string;
    commissionRate?: number;
  }) {
    return this.request<ApiSettlement>('/financials/settlements', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  markSettlementPaid(settlementId: string, reference: string) {
    return this.request<ApiSettlement>(`/financials/settlements/${settlementId}/paid`, {
      method: 'PATCH',
      body: JSON.stringify({ reference }),
    });
  }

  // ── FoodOps Copilot (Backend AI) ───────────────────────────────────────────
  aiComplete(payload: {
    promptKey: string;
    userPrompt: string;
    model?: string;
    requireJson?: boolean;
  }) {
    return this.request<ApiAiCompletionResponse>('/ai/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getAiUsageSummary() {
    return this.request<ApiAiUsageSummary>('/ai/usage');
  }

  askRestaurantAssistant(question: string, days = 7) {
    return this.request<{
      answer: string;
      groundedMetrics: Record<string, unknown>;
      provider: string;
      model: string;
      isFallback: boolean;
      latencyMs: number;
    }>('/ai/assistant/ask', {
      method: 'POST',
      body: JSON.stringify({ question, days }),
    });
  }

  getWeeklyAiSummary() {
    return this.request<{
      answer: string;
      groundedMetrics: Record<string, unknown>;
      provider: string;
      model: string;
      isFallback: boolean;
      latencyMs: number;
    }>('/ai/assistant/weekly-summary');
  }

  generateMenuCopy(payload: {
    itemName: string;
    ingredients?: string[];
    declaredAllergens?: string[];
    price?: number;
    cuisine?: string;
    tone?: 'warm' | 'concise' | 'upscale';
  }) {
    return this.request<{
      status: 'pending_review';
      requiresHumanReview: true;
      draft: {
        description: string;
        tags: string[];
        searchKeywords: string[];
        promoCaption: string;
      };
      isFallback: boolean;
    }>('/ai/menu-intelligence', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  askCustomerSupportAssistant(payload: {
    question: string;
    orderId?: string;
    restaurantId?: string;
    confirmCancel?: boolean;
  }) {
    return this.request<{
      answer: string;
      order: Record<string, unknown> | null;
      restaurant: Record<string, unknown> | null;
      requiresConfirmation: boolean;
      actionExecuted: boolean;
      proposedAction: Record<string, unknown> | null;
      isFallback: boolean;
    }>('/ai/support/ask', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  searchAiMenuRecommendations(payload: {
    query: string;
    maxBudget?: number;
    dietaryFlags?: string[];
    limit?: number;
  }) {
    return this.request<{
      query: string;
      effectiveBudget: number | null;
      summary: string;
      items: Array<{
        id: string;
        name: string;
        description: string | null;
        price: number;
        restaurantName: string | null;
      }>;
      isFallback: boolean;
    }>('/ai/recommendations/search', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // ── Predictive Intelligence ────────────────────────────────────────────────
  getDemandForecast(horizonDays = 7, historyDays = 56) {
    return this.request<{
      tenantId: string;
      currency: string;
      modelType: string;
      historicalOrdersCount: number;
      mlEligible: boolean;
      promoUpliftApplied: boolean;
      forecast: Array<{
        date: string;
        dayOfWeek: string;
        predictedOrders: number;
        predictedRevenue: number;
        confidenceLevel: 'high' | 'medium' | 'low';
        confidenceInterval: { lowOrders: number; highOrders: number };
      }>;
    }>(`/intelligence/forecast/demand?horizonDays=${horizonDays}&historyDays=${historyDays}`);
  }

  getStockShortagePredictions(lookbackDays = 14) {
    return this.request<{
      tenantId: string;
      lookbackDays: number;
      criticalCount: number;
      warningCount: number;
      predictions: Array<{
        ingredientId: string;
        name: string;
        unit: string;
        currentStock: number;
        dailyBurnRate: number;
        daysUntilDepletion: number | null;
        urgency: 'critical' | 'warning' | 'healthy';
        reorderSuggestion: {
          suggestedQuantity: number;
          estimatedCost: number;
          requiresManagerApproval: boolean;
        } | null;
      }>;
    }>(`/intelligence/predictions/stock-shortages?lookbackDays=${lookbackDays}`);
  }

  getRetentionAndDeliveryAnalysis(
    deliveryLookbackDays = 30,
    deliverySlaMinutes = 60,
  ) {
    const params = new URLSearchParams({
      deliveryLookbackDays: String(deliveryLookbackDays),
      deliverySlaMinutes: String(deliverySlaMinutes),
    });
    return this.request<{
      tenantId: string;
      asOf: string;
      retention: {
        inactivityBands: {
          activeWithinDays: number;
          atRiskAfterDays: number;
          churnedAfterDays: number;
        };
        totalCustomers: number;
        activeCustomers: number;
        atRiskCustomers: number;
        churnedCustomers: number;
        repeatCustomers: number;
        repeatCustomerRatePercent: number;
        churnRatePercent: number;
      };
      delivery: {
        period: { from: string; to: string; lookbackDays: number };
        slaMinutes: number;
        totalJobs: number;
        completedJobs: number;
        completedJobsWithoutTimestamps: number;
        openJobs: number;
        overdueOpenJobs: number;
        lateCompletedJobs: number;
        slaCompliancePercent: number | null;
        averageDeliveryMinutes: number | null;
        p90DeliveryMinutes: number | null;
        averageStageMinutes: {
          assignment: number | null;
          pickup: number | null;
          lastMile: number | null;
        };
        bottleneck: {
          stage: 'assignment' | 'pickup' | 'last_mile';
          averageMinutes: number;
        } | null;
      };
    }>(`/intelligence/retention-delivery?${params.toString()}`);
  }

  assessRisk(lookbackDays = 30) {
    return this.request<{
      tenantId: string;
      assessedAt: string;
      lookbackDays: number;
      scoringNote: string;
      detectedCount: number;
      cases: Array<{
        id: string;
        customerId: string | null;
        entityType: string;
        entityId: string;
        signal: string;
        score: number;
        severity: 'medium' | 'high';
        status: 'open' | 'appealed' | 'cleared' | 'escalated';
        summary: string;
        evidence: Record<string, number>;
        createdAt: string;
      }>;
    }>(`/intelligence/risk-assessment?lookbackDays=${lookbackDays}`);
  }

  listRiskCases(params?: { status?: 'open' | 'appealed' | 'cleared' | 'escalated'; limit?: number }) {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.limit !== undefined) query.set('limit', String(params.limit));
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return this.request<Array<{
      id: string;
      tenantId: string;
      customerId: string | null;
      entityType: string;
      entityId: string;
      signal: string;
      score: number;
      severity: 'medium' | 'high';
      status: 'open' | 'appealed' | 'cleared' | 'escalated';
      summary: string;
      evidence: Record<string, number>;
      reviewNote: string | null;
      appealReason: string | null;
      appealStatus: 'none' | 'pending' | 'accepted' | 'upheld';
      appealResponse: string | null;
      createdAt: string;
      updatedAt: string;
    }>>(`/intelligence/risk-cases${suffix}`);
  }

  listMyRiskCases() {
    return this.request<Array<{
      id: string;
      signal: string;
      score: number;
      severity: 'medium' | 'high';
      status: 'open' | 'appealed' | 'cleared' | 'escalated';
      summary: string;
      createdAt: string;
      appealStatus: 'none' | 'pending' | 'accepted' | 'upheld';
      appealReason: string | null;
      appealResponse: string | null;
    }>>('/intelligence/risk-cases/mine');
  }

  reviewRiskCase(caseId: string, decision: 'clear' | 'escalate', note?: string) {
    return this.request(`/intelligence/risk-cases/${encodeURIComponent(caseId)}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, note }),
    });
  }

  appealRiskCase(caseId: string, reason: string) {
    return this.request(`/intelligence/risk-cases/${encodeURIComponent(caseId)}/appeal`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  // ── Audit ──────────────────────────────────────────────────────────────────
  listAuditEvents(params?: { entityType?: string; action?: string; limit?: number; offset?: number }) {
    const qs = new URLSearchParams();
    if (params?.entityType) qs.set('entityType', params.entityType);
    if (params?.action) qs.set('action', params.action);
    if (params?.limit !== undefined) qs.set('limit', String(params.limit));
    if (params?.offset !== undefined) qs.set('offset', String(params.offset));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<ApiAuditEvent[]>(`/audit${suffix}`);
  }

  // ── Subscriptions & Entitlements ───────────────────────────────────────────
  listSubscriptionPlans() {
    return this.request<
      Array<{
        id: string;
        code: string;
        name: string;
        description: string | null;
        monthlyPriceMwk: number;
        annualPriceMwk: number;
        currency: string;
        features: Record<string, boolean>;
        limits: Record<string, number>;
        isActive: boolean;
      }>
    >('/subscriptions/plans');
  }

  getCurrentSubscription() {
    return this.request<{
      tenantId: string;
      periodKey: string;
      subscription: {
        id: string;
        status: string;
        billingCycle: string;
        currentPeriodEnd: string;
        plan: {
          code: string;
          name: string;
          features: Record<string, boolean>;
          limits: Record<string, number>;
        };
      } | null;
      usage: Array<{
        metricKey: string;
        periodKey: string;
        currentCount: number;
        limit: number | null;
        remaining: number | null;
        exceeded: boolean;
      }>;
    }>('/subscriptions/current');
  }

  checkEntitlement(featureKey: string) {
    return this.request<{
      allowed: boolean;
      featureKey: string;
      planCode: string | null;
      subscriptionStatus: string | null;
      reason?: string;
    }>(`/subscriptions/entitlements/${encodeURIComponent(featureKey)}`);
  }

  assignTenantPlan(
    tenantId: string,
    payload: { planCode: string; billingCycle?: 'monthly' | 'annual'; status?: string },
  ) {
    return this.request(`/subscriptions/tenants/${encodeURIComponent(tenantId)}/assign`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  selfServeOnboard(payload: {
    organizationName: string;
    tenantName: string;
    slug: string;
    city?: string;
    phone?: string;
    planCode?: string;
    billingCycle?: 'monthly' | 'annual';
    paymentMethod?: 'paychangu' | 'airtel_money' | 'tnm_mpamba';
    paymentPhone?: string;
    returnUrl?: string;
  }) {
    return this.request<{
      organization: { id: string; name: string };
      tenant: { id: string; slug: string; name: string };
      branch: { id: string };
      restaurant: { id: string };
      subscription: { id: string; status: string };
      invoice: { id: string; status: string; amountMwk: number };
      paymentUrl?: string;
    }>('/subscriptions/onboard', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  createBillingCheckout(payload: {
    planCode: string;
    billingCycle?: 'monthly' | 'annual';
    paymentMethod: 'paychangu' | 'airtel_money' | 'tnm_mpamba';
    phone?: string;
    returnUrl?: string;
  }) {
    return this.request<{
      invoice: { id: string; status: string; amountMwk: number; paymentUrl?: string | null };
      paymentUrl?: string;
    }>('/subscriptions/billing/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  listSubscriptionInvoices() {
    return this.request<
      Array<{
        id: string;
        planCode: string;
        billingCycle: string;
        amountMwk: number;
        currency: string;
        status: string;
        paymentMethod: string | null;
        paymentUrl: string | null;
        paidAt: string | null;
        createdAt: string;
      }>
    >('/subscriptions/invoices');
  }

  // ── White-Label & Localization ─────────────────────────────────────────────
  resolveWhiteLabelByHost(host: string) {
    return this.request<{
      tenantId: string;
      slug: string;
      subdomain: string;
      customDomain: string | null;
      defaultLocale: string;
      supportedLocales: string[];
      branding: {
        appName: string;
        tagline: string;
        logoUrl: string;
        faviconUrl: string;
        primaryColor: string;
        secondaryColor: string;
        accentColor: string;
        fontHeading: string;
        fontBody: string;
        borderRadius: string;
        supportEmail: string;
        supportPhone: string;
      };
      notificationTemplates: Record<string, { en?: string; ny?: string }>;
      licenseNotice: string;
    }>(`/whitelabel/resolve?host=${encodeURIComponent(host)}`);
  }

  getWhiteLabelConfig() {
    return this.request('/whitelabel');
  }

  updateWhiteLabelConfig(payload: {
    customDomain?: string;
    defaultLocale?: 'en' | 'ny';
    supportedLocales?: Array<'en' | 'ny'>;
    branding?: Record<string, string>;
    notificationTemplates?: Record<string, { en?: string; ny?: string }>;
  }) {
    return this.request('/whitelabel', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  getLocalizationBundle(locale: 'en' | 'ny') {
    return this.request<{
      locale: 'en' | 'ny';
      tenantId?: string;
      translations: Record<string, string>;
      licenseNotice: string;
    }>(`/whitelabel/localization/${locale}`);
  }

  getPlatformAdminBiSummary(lookbackDays = 30) {
    return this.request<{
      lookbackDays: number;
      currency: string;
      growth: {
        totalTenants: number;
        activeTenants: number;
        newTenantsInPeriod: number;
        activeSubscriptions: number;
      };
      revenue: {
        orderCount: number;
        gmvMwk: number;
        avgOrderValueMwk: number;
        settlementCount: number;
        settledGrossMwk: number;
        platformCommissionMwk: number;
        netPayoutsMwk: number;
      };
      exceptions: {
        pendingRefunds: number;
        openRiskCases: number;
        escalatedRiskCases: number;
        failedPayments: number;
        pastDueSubscriptions: number;
      };
      topTenants: Array<{
        tenantId: string;
        orderCount: number;
        gmvMwk: number;
      }>;
    }>(`/intelligence/platform-bi?lookbackDays=${lookbackDays}`);
  }
}

export function mapApiRestaurantToTenant(r: ApiRestaurant): Tenant {
  const prep = r.prepTimeAvg ?? 25;
  return {
    id: r.tenantId ?? r.id,
    restaurantId: r.id,
    name: r.name,
    slug: r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    tagline: r.description ?? 'Freshly prepared local & international cuisine',
    logo: r.logoUrl ?? '/umunthuhub-logo.png',
    banner: r.logoUrl ?? '/umunthuhub-logo.png',
    rating: 4.8,
    reviewsCount: 0,
    deliveryTime: `${prep}-${prep + 10} min`,
    deliveryFee: r.deliveryFee ?? 0,
    minOrder: r.minOrder ?? 0,
    address: r.address ?? '',
    city: r.city ?? 'Blantyre',
    cuisine: r.cuisine ?? 'Malawian',
    tags: r.cuisine ? r.cuisine.split(',').map((t) => t.trim()) : ['Malawian'],
    isOpen: r.isOpen ?? true,
    phone: r.phone ?? '',
    prepTimeAvg: prep,
    gmvToday: 0,
    activeOrdersCount: 0,
  };
}

export function mapApiMenuItemToMenuItem(
  item: ApiMenuItem,
  categoryName: MenuItem['category'] = 'Mains',
): MenuItem {
  return {
    id: item.id,
    tenantId: item.tenantId ?? item.restaurantId,
    name: item.name,
    description: item.description ?? '',
    price: Number(item.price),
    category: categoryName,
    image: item.imageUrl ?? '/umunthuhub-logo.png',
    inStock: item.isAvailable,
    prepTimeMinutes: 15,
    options: (item.customizations ?? []).map((group) => ({
      name: group.name,
      required: false,
      choices: (group.options ?? []).map((opt) => ({
        name: opt.name,
        priceDelta: Number(opt.price ?? 0),
      })),
    })),
  };
}

export function mapApiOrderToOrder(
  order: ApiOrder,
  options?: {
    tenantName?: string;
    tenantAddress?: string;
    latestPayment?: ApiPaymentTransaction;
  },
): Order {
  const addr = order.deliveryAddress ?? {};
  const addressStr =
    typeof addr['addressLine1'] === 'string'
      ? [addr['addressLine1'], addr['city']].filter(Boolean).join(', ')
      : JSON.stringify(addr);

  const latestPayment = options?.latestPayment;
  const paymentMethod: Order['paymentMethod'] =
    latestPayment?.method === 'paychangu'
      ? 'paychangu'
      : latestPayment?.method === 'cod'
        ? 'cod'
        : 'cod';

  return {
    id: order.id,
    orderNumber: `#ORD-${order.id.slice(0, 6).toUpperCase()}`,
    tenantId: order.tenantId,
    tenantName: options?.tenantName ?? 'Restaurant',
    tenantAddress: options?.tenantAddress ?? '',
    customerName:
      typeof addr['recipientName'] === 'string' ? addr['recipientName'] : 'Customer',
    customerPhone: typeof addr['phone'] === 'string' ? addr['phone'] : '',
    customerEmail: '',
    deliveryAddress: addressStr,
    items: (order.items ?? []).map((item) => ({
      menuItemId: item.menuItemId,
      name: item.name,
      quantity: item.quantity,
      price: Number(item.unitPrice),
      selectedOptions: (item.selectedOptions ?? []).reduce<Record<string, string>>(
        (acc, opt) => {
          acc[opt.name] = opt.value;
          return acc;
        },
        {},
      ),
    })),
    subtotal: Number(order.subtotal),
    deliveryFee: Number(order.deliveryFee),
    serviceFee: Number(order.taxAmount ?? 0),
    discount: 0,
    tip: 0,
    total: Number(order.totalAmount),
    status: (order.status as OrderStatus) ?? 'incoming',
    paymentMethod,
    paymentStatus: latestPayment?.status,
    paymentTransactionId: latestPayment?.id,
    paymentUrl:
      typeof latestPayment?.metadata?.['paymentUrl'] === 'string'
        ? latestPayment.metadata['paymentUrl']
        : undefined,
    txRef: latestPayment?.externalRef ?? undefined,
    currency: order.currency ?? 'MWK',
    createdAt: order.createdAt,
    estimatedDeliveryTime: order.estimatedReadyAt
      ? new Date(order.estimatedReadyAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '25-35 min',
    deliveryNotes: order.notes ?? undefined,
    cancelReason: order.cancelReason ?? undefined,
  };
}
