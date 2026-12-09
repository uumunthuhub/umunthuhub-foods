import { AsyncLocalStorage } from 'node:async_hooks';
import { ForbiddenException, Injectable } from '@nestjs/common';

export interface TenantContextData {
  tenantId?: string;
  branchId?: string;
  userId?: string;
  role?: string;
  isPlatformAdmin?: boolean;
}

/**
 * Holds request-scoped tenant isolation context using AsyncLocalStorage.
 */
@Injectable()
export class TenantContextService {
  private readonly storage = new AsyncLocalStorage<TenantContextData>();

  run<T>(context: TenantContextData, callback: () => T): T {
    return this.storage.run(context, callback);
  }

  getContext(): TenantContextData | undefined {
    return this.storage.getStore();
  }

  getTenantId(): string | undefined {
    return this.storage.getStore()?.tenantId;
  }

  requireTenantId(): string {
    const tenantId = this.getTenantId();
    if (!tenantId) {
      throw new ForbiddenException('Tenant context is required for this operation');
    }
    return tenantId;
  }

  getBranchId(): string | undefined {
    return this.storage.getStore()?.branchId;
  }

  isPlatformAdmin(): boolean {
    return Boolean(this.storage.getStore()?.isPlatformAdmin);
  }
}

