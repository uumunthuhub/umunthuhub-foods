import { UmunthuhubApiClient } from '@umunthuhub/shared-types';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export const customerApi = new UmunthuhubApiClient({
  baseUrl: API_BASE_URL,
  getToken: () =>
    typeof window !== 'undefined'
      ? window.localStorage.getItem('umunthuhub_access_token')
      : null,
  getTenantId: () =>
    typeof window !== 'undefined'
      ? window.localStorage.getItem('umunthuhub_tenant_id')
      : null,
});

export function setCustomerAuthToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) {
    window.localStorage.setItem('umunthuhub_access_token', token);
  } else {
    window.localStorage.removeItem('umunthuhub_access_token');
  }
}

export function setCustomerTenantId(tenantId: string | null) {
  if (typeof window === 'undefined') return;
  if (tenantId) {
    window.localStorage.setItem('umunthuhub_tenant_id', tenantId);
  } else {
    window.localStorage.removeItem('umunthuhub_tenant_id');
  }
}

