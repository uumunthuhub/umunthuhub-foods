'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { 
  Persona, VendorTab, RiderTab, AdminTab, CorporateTab,
  Tenant, MenuItem, Order, RiderJob, Promotion, SupportTicket, 
  TeamMember, CorporatePackage, OrderStatus,
  StaffMember, StaffShift, PlatformSettings, LoyaltyReward,
  mapApiRestaurantToTenant,
  mapApiMenuItemToMenuItem,
  mapApiOrderToOrder,
} from '@umunthuhub/shared-types';
import { dbService } from '../db/indexedDB';
import { adminApi, setAdminTenantId } from '../lib/api';
import confetti from 'canvas-confetti';

interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  message: string;
}

interface AppContextType {
  // Navigation & Personas
  persona: Persona;
  setPersona: (p: Persona) => void;
  vendorTab: VendorTab;
  setVendorTab: (t: VendorTab) => void;
  riderTab: RiderTab;
  setRiderTab: (t: RiderTab) => void;
  adminTab: AdminTab;
  setAdminTab: (t: AdminTab) => void;
  corporateTab: CorporateTab;
  setCorporateTab: (t: CorporateTab) => void;

  // Tenants
  tenants: Tenant[];
  currentTenantId: string;
  setCurrentTenantId: (id: string) => void;
  currentTenant: Tenant;
  selectedRestaurantId: string;
  setSelectedRestaurantId: (id: string) => void;
  selectedRestaurant: Tenant;
  currentOrganizationId: string;
  setCurrentOrganizationId: (id: string) => void;

  // Menu
  menuItems: MenuItem[];

  // Orders
  orders: Order[];
  activeOrder: Order | null;
  setActiveOrder: (order: Order | null) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;

  // Rider Logistics
  riderJobs: RiderJob[];
  currentJob: RiderJob | null;
  setCurrentJob: (job: RiderJob | null) => void;
  incomingOffer: RiderJob | null;
  setIncomingOffer: (job: RiderJob | null) => void;
  acceptRiderJob: (jobId: string) => void;
  declineRiderJob: (jobId: string) => void;
  advanceJobStatus: (jobId: string, nextStatus: RiderJob['status']) => void;
  toggleChecklistItem: (jobId: string, checkId: string) => void;
  completeJobWithPhoto: (jobId: string, photoUrl: string) => void;

  // Support & Chat
  supportTickets: SupportTicket[];
  activeTicket: SupportTicket | null;
  setActiveTicket: (ticket: SupportTicket | null) => void;
  sendSupportMessage: (ticketId: string, text: string, sender: 'customer' | 'agent') => void;
  resolveTicket: (ticketId: string, status: SupportTicket['status']) => void;

  // Promotions
  promotions: Promotion[];
  togglePromotionStatus: (promoId: string) => void;
  createPromotion: (promo: Omit<Promotion, 'id' | 'usageCount' | 'revenueGenerated'>) => void;

  // Corporate & Team
  corporatePackages: CorporatePackage[];
  teamMembers: TeamMember[];
  addTeamMember: (member: Omit<TeamMember, 'id' | 'lastActive'>) => void;
  addTenantVenue: (tenant: Omit<Tenant, 'id' | 'gmvToday' | 'activeOrdersCount'>) => void;

  // Staff & Shifts Management
  staffMembers: StaffMember[];
  staffShifts: StaffShift[];
  addStaffMember: (staff: Omit<StaffMember, 'id'>) => void;
  updateStaffMember: (staff: StaffMember) => void;
  deleteStaffMember: (id: string) => void;
  updateStaffStatus: (id: string, status: StaffMember['status']) => void;
  addStaffShift: (shift: Omit<StaffShift, 'id'>) => void;
  deleteStaffShift: (id: string) => void;

  // Platform & Store Settings
  platformSettings: PlatformSettings;
  updatePlatformSettings: (settings: Partial<PlatformSettings>) => void;

  // Loyalty Program
  loyaltyRewards: LoyaltyReward[];
  loyaltyPoints: number;

  // Menu Management
  addMenuItem: (item: Omit<MenuItem, 'id'>) => void;
  updateMenuItem: (item: MenuItem) => void;
  toggleItemStock: (itemId: string) => void;

  // Modals & UI Controls
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isItemModalOpen: boolean;
  selectedItemForModal: MenuItem | null;
  openItemModal: (item: MenuItem) => void;
  closeItemModal: () => void;
  isSOSModalOpen: boolean;
  setIsSOSModalOpen: (open: boolean) => void;
  isMobileSidebarOpen: boolean;
  setIsMobileSidebarOpen: (open: boolean) => void;
  isSidebarCollapsed: boolean;
  setIsSidebarCollapsed: (collapsed: boolean) => void;

  // Theme System
  themeMode: 'light' | 'dark';
  setThemeMode: (mode: 'light' | 'dark') => void;
  toggleThemeMode: () => void;
  isThemeTransitioning: boolean;

  // Toasts
  toasts: ToastMessage[];
  showToast: (title: string, message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // Auth
  signOut: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation State
  const [persona, setPersona] = useState<Persona>('admin');
  const [vendorTab, setVendorTab] = useState<VendorTab>('dashboard');
  const [riderTab, setRiderTab] = useState<RiderTab>('radar');
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [corporateTab, setCorporateTab] = useState<CorporateTab>('catalog');

  // Tenants & Store State
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [currentTenantId, setCurrentTenantId] = useState<string>('');
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>('');
  const [currentOrganizationId, setCurrentOrganizationId] = useState<string>('');

  // Menu State
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

  // Orders State
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);

  // Rider State
  const [riderJobs, setRiderJobs] = useState<RiderJob[]>([]);
  const [currentJob, setCurrentJob] = useState<RiderJob | null>(null);
  const [incomingOffer, setIncomingOffer] = useState<RiderJob | null>(null);

  // Support State
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);


  // Corporate & Team State
  const [corporatePackages] = useState<CorporatePackage[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [staffShifts, setStaffShifts] = useState<StaffShift[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(() => dbService.getPlatformSettings());
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loyaltyRewards, setLoyaltyRewards] = useState<LoyaltyReward[]>([]);
  const [loyaltyPoints, setLoyaltyPoints] = useState<number>(0);

  // UI Modal States
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [selectedItemForModal, setSelectedItemForModal] = useState<MenuItem | null>(null);
  const [isSOSModalOpen, setIsSOSModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Theme State
  const [themeMode, setThemeModeState] = useState<'light' | 'dark'>('light');
  const [isThemeTransitioning, setIsThemeTransitioning] = useState(false);

  const toggleThemeMode = useCallback(() => {
    console.log('toggleThemeMode called, current mode:', themeMode);
    setIsThemeTransitioning(true);
    setTimeout(() => {
      setThemeModeState((prev) => {
        const newMode = prev === 'light' ? 'dark' : 'light';
        console.log('Theme mode changing from', prev, 'to', newMode);
        return newMode;
      });
      setTimeout(() => setIsThemeTransitioning(false), 300);
    }, 50);
  }, [themeMode]);

  const setThemeMode = useCallback((mode: 'light' | 'dark') => {
    if (mode === themeMode) return;
    setIsThemeTransitioning(true);
    setTimeout(() => {
      setThemeModeState(mode);
      setTimeout(() => setIsThemeTransitioning(false), 300);
    }, 50);
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
  }, [themeMode]);

  useEffect(() => {
    setAdminTenantId(currentTenantId);
  }, [currentTenantId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const apiRestaurants = await adminApi.getAllRestaurants();
        if (cancelled) return;
        const mappedTenants = apiRestaurants.map(mapApiRestaurantToTenant);
        setTenants(mappedTenants);

        const targetTenantId = currentTenantId || mappedTenants[0]?.id || '';
        if (!currentTenantId && targetTenantId) {
          setCurrentTenantId(targetTenantId);
          setSelectedRestaurantId(targetTenantId);
        }

        if (!targetTenantId) return;
        setAdminTenantId(targetTenantId);

        const [menuCategories, apiOrders, apiPromos] = await Promise.all([
          adminApi.getRestaurantMenu(targetTenantId).catch(() => []),
          adminApi.listTenantOrders().catch(() => []),
          adminApi.listPromotions().catch(() => []),
        ]);
        if (cancelled) return;

        setMenuItems(
          menuCategories.flatMap((cat) =>
            cat.items.map((item) =>
              mapApiMenuItemToMenuItem(item, (cat.name as MenuItem['category']) || 'Mains'),
            ),
          ),
        );

        const activeTenant = mappedTenants.find((t) => t.id === targetTenantId);
        const mappedOrders = apiOrders.map((o) =>
          mapApiOrderToOrder(o, {
            tenantName: activeTenant?.name,
            tenantAddress: activeTenant?.address,
          }),
        );
        setOrders(mappedOrders);
        setActiveOrder(
          mappedOrders.find((o) => o.status !== 'delivered' && o.status !== 'cancelled') ??
            mappedOrders[0] ??
            null,
        );

        setPromotions(
          apiPromos.map((p) => ({
            id: p.id,
            tenantId: p.tenantId,
            code: p.code,
            description: p.description ?? '',
            discountType: p.discountType,
            discountValue: Number(p.discountValue),
            minOrder: Number(p.minOrder),
            maxDiscount: p.maxDiscount != null ? Number(p.maxDiscount) : undefined,
            usageCount: p.usageCount,
            usageLimit: p.usageLimit,
            expiresAt: p.expiresAt ?? '',
            isActive: p.isActive,
            revenueGenerated: 0,
            targetAudience:
              (p.targetSegment as Promotion['targetAudience']) || 'All Customers',
          })),
        );
      } catch {
        // Backend unreachable or unauthenticated
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentTenantId]);

  useEffect(() => {
    const overlay = document.getElementById('theme-transition-overlay');
    if (overlay) {
      if (isThemeTransitioning) {
        overlay.classList.add('active');
      } else {
        overlay.classList.remove('active');
      }
    }
  }, [isThemeTransitioning]);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((title: string, message: string, type: ToastMessage['type'] = 'info') => {
    const id = 'toast-' + Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const signOut = useCallback(() => {
    // Reset navigation state
    setPersona('admin');
    setVendorTab('dashboard');
    setRiderTab('radar');
    setAdminTab('overview');
    setCorporateTab('catalog');
    
    // Close modals
    setIsAuthModalOpen(false);
    setIsMobileSidebarOpen(false);
    
    // Show toast
    showToast('Signed Out', 'You have been signed out successfully', 'info');
    
    // Reload page to return to welcome screen
    window.location.href = '/';
  }, [showToast]);

  // Derived current tenant & selected restaurant
  const currentTenant = tenants.find((t) => t.id === currentTenantId) || tenants[0];
  const selectedRestaurant = tenants.find((t) => t.id === selectedRestaurantId) || tenants[0];

  // Refresh live data from API
  const refreshData = useCallback(() => {
    void (async () => {
      try {
        const apiRestaurants = await adminApi.getAllRestaurants();
        const mappedTenants = apiRestaurants.map(mapApiRestaurantToTenant);
        setTenants(mappedTenants);
        const targetTenantId = currentTenantId || mappedTenants[0]?.id || '';
        if (!targetTenantId) return;
        setAdminTenantId(targetTenantId);
        const [menuCategories, apiOrders, apiPromos] = await Promise.all([
          adminApi.getRestaurantMenu(targetTenantId).catch(() => []),
          adminApi.listTenantOrders().catch(() => []),
          adminApi.listPromotions().catch(() => []),
        ]);
        setMenuItems(
          menuCategories.flatMap((cat) =>
            cat.items.map((item) =>
              mapApiMenuItemToMenuItem(item, (cat.name as MenuItem['category']) || 'Mains'),
            ),
          ),
        );
        const activeTenant = mappedTenants.find((t) => t.id === targetTenantId);
        setOrders(
          apiOrders.map((o) =>
            mapApiOrderToOrder(o, {
              tenantName: activeTenant?.name,
              tenantAddress: activeTenant?.address,
            }),
          ),
        );
        setPromotions(
          apiPromos.map((p) => ({
            id: p.id,
            tenantId: p.tenantId,
            code: p.code,
            description: p.description ?? '',
            discountType: p.discountType,
            discountValue: Number(p.discountValue),
            minOrder: Number(p.minOrder),
            maxDiscount: p.maxDiscount != null ? Number(p.maxDiscount) : undefined,
            usageCount: p.usageCount,
            usageLimit: p.usageLimit,
            expiresAt: p.expiresAt ?? '',
            isActive: p.isActive,
            revenueGenerated: 0,
            targetAudience:
              (p.targetSegment as Promotion['targetAudience']) || 'All Customers',
          })),
        );
      } catch {
        // Ignore if offline or unauthenticated
      }
    })();
  }, [currentTenantId]);

  // Play audio chimes
  const playSound = (soundType: 'success' | 'alert' | 'ding') => {
    try {
      const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (soundType === 'success') {
        osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
        osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); // E5
        osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2); // G5
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.35);
      } else if (soundType === 'alert') {
        osc.frequency.setValueAtTime(880, audioCtx.currentTime);
        osc.frequency.setValueAtTime(660, audioCtx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.3);
      } else {
        osc.frequency.setValueAtTime(700, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.2);
      }
    } catch {
      // Audio context might be restricted before interaction
    }
  };

  const openItemModal = (item: MenuItem) => {
    setSelectedItemForModal(item);
    setIsItemModalOpen(true);
  };

  const closeItemModal = () => {
    setSelectedItemForModal(null);
    setIsItemModalOpen(false);
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status } : o)),
    );
    if (activeOrder && activeOrder.id === orderId) {
      setActiveOrder((prev) => prev ? { ...prev, status } : null);
    }
    void adminApi.updateOrderStatus(orderId, status).catch(() => undefined);
    showToast('Order Status Updated', `Order marked as ${status.replace('_', ' ').toUpperCase()}`, 'info');
  };

  // Rider actions
  const acceptRiderJob = (jobId: string) => {
    dbService.updateRiderJobStatus(jobId, 'accepted');
    refreshData();
    const job = dbService.getRiderJobs().find(j => j.id === jobId);
    if (job) setCurrentJob(job);
    setIncomingOffer(null);
    playSound('success');
    showToast('Delivery Accepted!', 'Navigate to restaurant for pickup', 'success');
    setRiderTab('active_job');
  };

  const declineRiderJob = (jobId: string) => {
    dbService.updateRiderJobStatus(jobId, 'declined');
    refreshData();
    setIncomingOffer(null);
    showToast('Offer Declined', 'Searching for next nearby dispatch...', 'info');
  };

  const advanceJobStatus = (jobId: string, nextStatus: RiderJob['status']) => {
    dbService.updateRiderJobStatus(jobId, nextStatus);
    refreshData();
    const job = dbService.getRiderJobs().find(j => j.id === jobId);
    if (job) setCurrentJob(job);
    playSound('ding');
    showToast('Job Updated', `Delivery is now ${nextStatus.replace('_', ' ')}`, 'info');
  };

  const toggleChecklistItem = (jobId: string, checkId: string) => {
    dbService.toggleJobChecklistItem(jobId, checkId);
    refreshData();
    const job = dbService.getRiderJobs().find(j => j.id === jobId);
    if (job) setCurrentJob({ ...job });
  };

  const completeJobWithPhoto = (jobId: string, photoUrl: string) => {
    const job = dbService.getRiderJobs().find(j => j.id === jobId);
    if (job) {
      job.proofPhoto = photoUrl;
      dbService.updateRiderJobStatus(jobId, 'completed');
      refreshData();
      setCurrentJob(null);
      confetti({
        particleCount: 80,
        spread: 80,
        origin: { y: 0.7 }
      });
      playSound('success');
      showToast('Delivery Completed! 🎉', `Earned $${job.payout.toFixed(2)} payout!`, 'success');
      setRiderTab('earnings');
    }
  };

  // Support & Chat
  const sendSupportMessage = (ticketId: string, text: string, sender: 'customer' | 'agent') => {
    dbService.sendSupportMessage(ticketId, text, sender);
    refreshData();
    const t = dbService.getSupportTickets().find(tk => tk.id === ticketId);
    if (t) setActiveTicket({ ...t });
    playSound('ding');

    // Auto-respond simulation if customer sent
    if (sender === 'customer') {
      setTimeout(() => {
        dbService.sendSupportMessage(ticketId, 'Our kitchen supervisor has acknowledged your note. A real-time update has been pushed to the driver.', 'agent');
        refreshData();
        const updated = dbService.getSupportTickets().find(tk => tk.id === ticketId);
        if (updated) setActiveTicket({ ...updated });
        playSound('ding');
      }, 1400);
    }
  };

  const resolveTicket = (ticketId: string, status: SupportTicket['status']) => {
    dbService.resolveTicket(ticketId, status);
    refreshData();
    const t = dbService.getSupportTickets().find(tk => tk.id === ticketId);
    if (t) setActiveTicket({ ...t });
    showToast('Ticket Updated', `Ticket marked as ${status.toUpperCase()}`, 'success');
  };

  // Admin & Management
  const addTeamMember = (member: Omit<TeamMember, 'id' | 'lastActive'>) => {
    const newMember: TeamMember = {
      ...member,
      id: 'tm-' + Date.now(),
      lastActive: 'Just invited'
    };
    dbService.addTeamMember(newMember);
    refreshData();
    showToast('Invitation Sent', `${member.name} (${member.email}) invited as ${member.role}`, 'success');
  };

  const addTenantVenue = (tenantData: Omit<Tenant, 'id' | 'gmvToday' | 'activeOrdersCount'>) => {
    const newTenant: Tenant = {
      ...tenantData,
      id: 'tenant-' + tenantData.slug,
      gmvToday: 0,
      activeOrdersCount: 0
    };
    dbService.addTenant(newTenant);
    refreshData();
    showToast('Venue Created!', `${newTenant.name} is now registered in the ecosystem.`, 'success');
  };

  const togglePromotionStatus = (promoId: string) => {
    setPromotions((prev) =>
      prev.map((p) => (p.id === promoId ? { ...p, isActive: !p.isActive } : p)),
    );
  };

  const createPromotion = (promoData: Omit<Promotion, 'id' | 'usageCount' | 'revenueGenerated'>) => {
    const newPromo: Promotion = {
      ...promoData,
      id: 'promo-' + Date.now(),
      usageCount: 0,
      revenueGenerated: 0
    };
    setPromotions((prev) => [newPromo, ...prev]);
    const targetSegmentMap: Record<
      Promotion['targetAudience'],
      'all' | 'first_time' | 'vip' | 'churn_risk'
    > = {
      'All Customers': 'all',
      'First-Time': 'first_time',
      'VIP Loyalty': 'vip',
      'Late Night': 'all',
    };
    void adminApi
      .createPromotion({
        code: promoData.code,
        description: promoData.description,
        discountType: promoData.discountType,
        discountValue: promoData.discountValue,
        minOrder: promoData.minOrder,
        maxDiscount: promoData.maxDiscount,
        usageLimit: promoData.usageLimit,
        targetSegment: targetSegmentMap[promoData.targetAudience] ?? 'all',
        expiresAt: promoData.expiresAt || undefined,
      })
      .then(() => refreshData())
      .catch(() => undefined);
    showToast('Promotion Created', `Code ${newPromo.code} is now active!`, 'success');
  };

  const addMenuItem = (itemData: Omit<MenuItem, 'id'>) => {
    const newItem: MenuItem = {
      ...itemData,
      id: 'item-' + Date.now()
    };
    setMenuItems((prev) => [newItem, ...prev]);
    showToast('Menu Item Added', `${newItem.name} added to ${currentTenant?.name ?? 'store'}`, 'success');
  };

  const updateMenuItem = (item: MenuItem) => {
    setMenuItems((prev) => prev.map((m) => (m.id === item.id ? item : m)));
    void adminApi
      .updateMenuItem(item.id, {
        name: item.name,
        description: item.description,
        price: item.price,
        isAvailable: item.inStock,
      })
      .catch(() => undefined);
    showToast('Menu Item Updated', `${item.name} changes saved successfully`, 'success');
  };

  const toggleItemStock = (itemId: string) => {
    const existing = menuItems.find((i) => i.id === itemId);
    setMenuItems((prev) =>
      prev.map((m) => (m.id === itemId ? { ...m, inStock: !m.inStock } : m)),
    );
    if (existing) {
      void adminApi.setMenuItemAvailability(itemId, !existing.inStock).catch(() => undefined);
    }
  };

  // Staff & Shifts Management
  const addStaffMember = (staffData: Omit<StaffMember, 'id'>) => {
    const newStaff: StaffMember = {
      ...staffData,
      id: 'staff-' + Date.now()
    };
    dbService.addStaffMember(newStaff);
    refreshData();
    showToast('Staff Member Added', `${newStaff.name} assigned to ${newStaff.storeName}`, 'success');
  };

  const updateStaffMember = (staff: StaffMember) => {
    dbService.updateStaffMember(staff);
    refreshData();
    showToast('Staff Record Updated', `${staff.name}'s profile & permissions updated`, 'success');
  };

  const deleteStaffMember = (id: string) => {
    const target = staffMembers.find((s: { id: string; }) => s.id === id);
    dbService.deleteStaffMember(id);
    refreshData();
    showToast('Staff Member Removed', target ? `${target.name} has been removed` : 'Staff removed', 'info');
  };

  const updateStaffStatus = (id: string, status: StaffMember['status']) => {
    dbService.updateStaffStatus(id, status);
    refreshData();
    const target = staffMembers.find((s: { id: string; }) => s.id === id);
    const label = status === 'on_shift' ? 'Clocked In' : status === 'on_break' ? 'On Break' : status === 'off_duty' ? 'Clocked Out' : 'On Leave';
    showToast(`Staff Status: ${label}`, target ? `${target.name} is now ${label.toLowerCase()}` : 'Status updated', 'info');
  };

  const addStaffShift = (shiftData: Omit<StaffShift, 'id'>) => {
    const newShift: StaffShift = {
      ...shiftData,
      id: 'shift-' + Date.now()
    };
    dbService.addStaffShift(newShift);
    refreshData();
    showToast('Shift Scheduled', `${newShift.staffName} scheduled on ${newShift.day}`, 'success');
  };

  const deleteStaffShift = (id: string) => {
    dbService.deleteStaffShift(id);
    refreshData();
    showToast('Shift Cancelled', 'Scheduled shift has been removed', 'info');
  };

  // Platform Settings Management
  const updatePlatformSettings = (newSettings: Partial<PlatformSettings>) => {
    const updated = dbService.updatePlatformSettings(newSettings);
    setPlatformSettings(updated);
    showToast('Settings Saved', 'Platform & store preferences updated successfully', 'success');
  };

  return (
    <AppContext.Provider
      value={{
        persona,
        setPersona,
        vendorTab,
        setVendorTab,
        riderTab,
        setRiderTab,
        adminTab,
        setAdminTab,
        corporateTab,
        setCorporateTab,

        tenants,
        currentTenantId,
        setCurrentTenantId,
        currentTenant,
        selectedRestaurantId,
        setSelectedRestaurantId,
        selectedRestaurant,
        currentOrganizationId,
        setCurrentOrganizationId,

        menuItems,

        orders,
        activeOrder,
        setActiveOrder,
        updateOrderStatus,

        riderJobs,
        currentJob,
        setCurrentJob,
        incomingOffer,
        setIncomingOffer,
        acceptRiderJob,
        declineRiderJob,
        advanceJobStatus,
        toggleChecklistItem,
        completeJobWithPhoto,

        supportTickets,
        activeTicket,
        setActiveTicket,
        sendSupportMessage,
        resolveTicket,

        promotions,
        togglePromotionStatus,
        createPromotion,

        corporatePackages,
        teamMembers,
        addTeamMember,
        addTenantVenue,

        staffMembers,
        staffShifts,
        addStaffMember,
        updateStaffMember,
        deleteStaffMember,
        updateStaffStatus,
        addStaffShift,
        deleteStaffShift,

        platformSettings,
        updatePlatformSettings,

        loyaltyRewards,
        loyaltyPoints,

        addMenuItem,
        updateMenuItem,
        toggleItemStock,

        isAuthModalOpen,
        setIsAuthModalOpen,
        isItemModalOpen,
        selectedItemForModal,
        openItemModal,
        closeItemModal,
        isSOSModalOpen,
        setIsSOSModalOpen,
        isMobileSidebarOpen,
        setIsMobileSidebarOpen,
        isSidebarCollapsed,
        setIsSidebarCollapsed,

        themeMode: themeMode,
        setThemeMode,
        toggleThemeMode,
        isThemeTransitioning,

        toasts,
        showToast,
        dismissToast,
        signOut,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
