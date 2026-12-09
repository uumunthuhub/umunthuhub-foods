import { UmunthuhubApiClient } from '@umunthuhub/shared-types';

let authToken: string | null = null;
let currentTenantId: string | null = null;

export const mobileApi = new UmunthuhubApiClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
  getToken: () => authToken,
  getTenantId: () => currentTenantId,
});

export function setMobileAuthToken(token: string | null) {
  authToken = token;
}

export function setMobileTenantId(tenantId: string | null) {
  currentTenantId = tenantId;
}

