import { UserRole } from "./auth.types.js";

export enum Permission {
  MenuRead = "menu:read",
  MenuWrite = "menu:write",
  OrderRead = "order:read",
  OrderCreate = "order:create",
  OrderManage = "order:manage",
  OrderCancel = "order:cancel",
  KdsRead = "kds:read",
  KdsUpdate = "kds:update",
  RefundApprove = "refund:approve",
  StaffManage = "staff:manage",
  FinancialsRead = "financials:read",
  TenantManage = "tenant:manage",
  AuditRead = "audit:read",
  RiskReview = "risk:review",
  AiCopilotUse = "ai:copilot:use",
  PlatformAdmin = "platform:admin",
}

export enum TenantRole {
  Owner = "owner",
  Manager = "manager",
  KitchenStaff = "kitchen_staff",
  FrontDesk = "front_desk",
  CorporateManager = "corporate_manager",
  Admin = "admin",
}

const ALL_PERMISSIONS = Object.values(Permission);

export const TENANT_ROLE_PERMISSIONS: Record<string, Permission[]> = {
  [TenantRole.Admin]: ALL_PERMISSIONS,
  [TenantRole.Owner]: [
    Permission.MenuRead,
    Permission.MenuWrite,
    Permission.OrderRead,
    Permission.OrderManage,
    Permission.OrderCancel,
    Permission.KdsRead,
    Permission.KdsUpdate,
    Permission.RefundApprove,
    Permission.StaffManage,
    Permission.FinancialsRead,
    Permission.TenantManage,
    Permission.AuditRead,
    Permission.RiskReview,
    Permission.AiCopilotUse,
  ],
  [TenantRole.Manager]: [
    Permission.MenuRead,
    Permission.MenuWrite,
    Permission.OrderRead,
    Permission.OrderManage,
    Permission.OrderCancel,
    Permission.KdsRead,
    Permission.KdsUpdate,
    Permission.StaffManage,
    Permission.FinancialsRead,
    Permission.AuditRead,
    Permission.RiskReview,
    Permission.AiCopilotUse,
  ],
  [TenantRole.KitchenStaff]: [
    Permission.MenuRead,
    Permission.OrderRead,
    Permission.KdsRead,
    Permission.KdsUpdate,
    Permission.AiCopilotUse,
  ],
  [TenantRole.FrontDesk]: [
    Permission.MenuRead,
    Permission.OrderRead,
    Permission.OrderCreate,
    Permission.OrderManage,
    Permission.AiCopilotUse,
  ],
  [TenantRole.CorporateManager]: [
    Permission.MenuRead,
    Permission.OrderRead,
    Permission.OrderCreate,
    Permission.FinancialsRead,
    Permission.AiCopilotUse,
  ],
};

export const USER_ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.Admin]: ALL_PERMISSIONS,
  [UserRole.Vendor]: TENANT_ROLE_PERMISSIONS[TenantRole.Owner],
  [UserRole.Customer]: [
    Permission.MenuRead,
    Permission.OrderRead,
    Permission.OrderCreate,
    Permission.OrderCancel,
    Permission.AiCopilotUse,
  ],
  [UserRole.Rider]: [Permission.OrderRead, Permission.AiCopilotUse],
  [UserRole.Corporate]: TENANT_ROLE_PERMISSIONS[TenantRole.CorporateManager],
};

export function resolvePermissionsForRole(role: string): Permission[] {
  if (role in TENANT_ROLE_PERMISSIONS) {
    return TENANT_ROLE_PERMISSIONS[role];
  }
  if (role in USER_ROLE_PERMISSIONS) {
    return USER_ROLE_PERMISSIONS[role as UserRole];
  }
  return [];
}
