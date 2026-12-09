import { create } from 'zustand';
import {
  UmunthuhubApiClient,
  type ApiDeliveryJob,
  type RiderJob,
} from '@umunthuhub/shared-types';

let accessToken: string | null = null;
let activeTenantId: string | null = null;

export const riderApi = new UmunthuhubApiClient({
  baseUrl:
    process.env.EXPO_PUBLIC_API_URL ?? 'http://192.168.160.71:4000/api/v1',
  getToken: () => accessToken,
  getTenantId: () => activeTenantId,
});

function mapApiJobToRiderJob(job: ApiDeliveryJob): RiderJob {
  const status = (job.status as RiderJob['status']) || 'offered';
  return {
    id: job.id,
    orderId: job.orderId,
    orderNumber: `#ORD-${job.orderId.slice(0, 6).toUpperCase()}`,
    tenantId: job.tenantId,
    tenantName: 'Pickup Kitchen',
    tenantAddress: 'Tenant Dispatch',
    tenantPhone: '',
    customerName: 'Customer',
    customerAddress: 'Delivery Dropoff',
    customerPhone: '',
    payout: Number(job.payoutAmount ?? 0),
    baseFare: Number(job.payoutAmount ?? 0),
    tip: 0,
    distanceKm: 0,
    estimatedMinutes: 20,
    itemsCount: 1,
    itemsList: [],
    expiresAt: job.offerExpiresAt
      ? new Date(job.offerExpiresAt).getTime()
      : Date.now() + 60_000,
    status,
    checklist: [
      { id: 'order', label: 'Confirm order number with restaurant', checked: false },
      { id: 'items', label: 'Check all items are packed', checked: false },
    ],
    deliveryNotes: job.deliveryNotes ?? undefined,
  };
}

interface RiderState {
  jobs: RiderJob[];
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  loadJobs: () => Promise<void>;
  acceptJob: (jobId: string) => void;
  declineJob: (jobId: string) => void;
  advanceJob: (jobId: string) => void;
  toggleChecklistItem: (jobId: string, itemId: string) => void;
}

const nextJobStatus: Partial<
  Record<RiderJob['status'], 'at_pickup' | 'picked_up' | 'at_dropoff' | 'completed'>
> = {
  accepted: 'at_pickup',
  at_pickup: 'picked_up',
  picked_up: 'at_dropoff',
  at_dropoff: 'completed',
};

export const useRiderStore = create<RiderState>((set, get) => ({
  jobs: [],
  isLoading: false,
  isAuthenticated: false,
  error: null,

  signIn: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await riderApi.login(email.trim(), password);
      accessToken = res.session?.accessToken ?? null;
      set({ isAuthenticated: Boolean(accessToken), isLoading: false });
      await get().loadJobs();
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Sign in failed',
      });
    }
  },

  loadJobs: async () => {
    if (!accessToken) return;
    set({ isLoading: true, error: null });
    try {
      const apiJobs = await riderApi.listMyDeliveryJobs();
      set({
        jobs: apiJobs.map(mapApiJobToRiderJob),
        isLoading: false,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load delivery jobs',
      });
    }
  },

  acceptJob: (jobId) => {
    set((state) => ({
      jobs: state.jobs.map((job) =>
        job.id === jobId && job.status === 'offered'
          ? { ...job, status: 'accepted' }
          : job,
      ),
    }));
    void riderApi.acceptDeliveryJob(jobId).catch(() => undefined);
  },

  declineJob: (jobId) => {
    set((state) => ({
      jobs: state.jobs.map((job) =>
        job.id === jobId && job.status === 'offered'
          ? { ...job, status: 'declined' }
          : job,
      ),
    }));
    void riderApi.declineDeliveryJob(jobId).catch(() => undefined);
  },

  advanceJob: (jobId) => {
    const current = get().jobs.find((j) => j.id === jobId);
    const nextStatus = current ? nextJobStatus[current.status] : undefined;
    if (!nextStatus) return;

    set((state) => ({
      jobs: state.jobs.map((job) =>
        job.id === jobId ? { ...job, status: nextStatus } : job,
      ),
    }));
    void riderApi
      .updateDeliveryJobStatus(jobId, { status: nextStatus })
      .catch(() => undefined);
  },

  toggleChecklistItem: (jobId, itemId) =>
    set((state) => ({
      jobs: state.jobs.map((job) =>
        job.id === jobId
          ? {
              ...job,
              checklist: job.checklist.map((item) =>
                item.id === itemId ? { ...item, checked: !item.checked } : item,
              ),
            }
          : job,
      ),
    })),
}));
