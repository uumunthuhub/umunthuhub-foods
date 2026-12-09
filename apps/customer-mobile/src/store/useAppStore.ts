import { create } from 'zustand';
import {
  mapApiMenuItemToMenuItem,
  mapApiRestaurantToTenant,
  type MenuItem as SharedMenuItem,
  type Tenant,
} from '@umunthuhub/shared-types';
import { mobileApi, setMobileAuthToken, setMobileTenantId } from '../services/api';

export interface CartItem {
  id: string;
  menuItemId: string;
  quantity: number;
  price: number;
  name: string;
  rewardCategory?: 'side' | 'drink';
}

export type OrderStatus = 'incoming' | 'cooking' | 'ready' | 'picked_up' | 'delivered';

export interface Order {
  id: string;
  orderNumber: string;
  tenantName: string;
  items: { name: string; quantity: number; price: number }[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  tip: number;
  discount: number;
  total: number;
  status: OrderStatus;
  paymentMethod: string;
  address: string;
  recipientName: string;
  recipientPhone: string;
  deliveryInstructions: string;
  rewardCode?: string;
  estimatedDeliveryTime: string;
  placedAt: string;
  riderName: string;
  riderRating: number;
  riderVehicle: string;
  riderAvatar?: string;
}

export interface LoyaltyReward {
  id: string;
  title: string;
  pointsCost: number;
  description: string;
  promoCode: string;
  benefit: 'discount' | 'free-item' | 'free-delivery';
  minimumSubtotal?: number;
  discountAmount?: number;
}

export interface RedeemedReward extends LoyaltyReward {
  redeemedAt: string;
  usesRemaining: number;
  usedAt?: string;
}

export const LOYALTY_REWARDS: LoyaltyReward[] = [
  {
    id: 'rew-1',
    title: '$10 Off Any Gourmet Order',
    pointsCost: 500,
    description: 'Apply $10 off orders over $25 at any restaurant.',
    promoCode: 'REWARD-10-UMUNTHU',
    benefit: 'discount',
    minimumSubtotal: 25,
    discountAmount: 10,
  },
  {
    id: 'rew-2',
    title: 'Free Artisanal Side or Drink',
    pointsCost: 350,
    description: 'Claim a complimentary craft drink or gourmet side with a main.',
    promoCode: 'FREE-SIDE-CRAFT',
    benefit: 'free-item',
  },
  {
    id: 'rew-3',
    title: 'Free Priority Delivery',
    pointsCost: 200,
    description: 'Redeem zero delivery fees on your next three meals.',
    promoCode: 'DELIV-VIP-FREE',
    benefit: 'free-delivery',
  },
];

interface AppState {
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, 'id'>) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  cartTotal: () => number;
  cartCount: () => number;
  orders: Order[];
  activeOrderId: string | null;
  loyaltyPoints: number;
  lifetimeLoyaltyPoints: number;
  redeemedRewards: RedeemedReward[];
  redeemReward: (rewardId: string) => boolean;
  placeOrder: (details: {
    items: CartItem[];
    subtotal: number;
    deliveryFee: number;
    tax: number;
    tip: number;
    total: number;
    paymentMethod: string;
    address: string;
    recipientName: string;
    recipientPhone: string;
    deliveryInstructions: string;
    discount: number;
    redeemedRewardId?: string;
    rewardItem?: CartItem;
  }) => Order;
  advanceOrderStatus: (orderId: string) => void;
  isAuthenticated: boolean;
  login: () => void;
  logout: () => void;
  restaurants: Tenant[];
  menuItems: SharedMenuItem[];
  hydrateFromApi: (restaurantId?: string) => Promise<void>;
  loginWithApi: (email: string, password: string) => Promise<boolean>;
}

const RIDERS = [
  { name: 'Leo Vasquez', rating: 4.98, vehicle: 'Yamaha E-Moped (UMN-582)' },
  { name: 'Priya Nair', rating: 4.95, vehicle: 'Honda CB500 (UMN-774)' },
  { name: 'Kofi Mensah', rating: 4.97, vehicle: 'Electric Cargo Bike (UMN-219)' },
];

export const useAppStore = create<AppState>((set, get) => ({
  cart: [],
  isAuthenticated: true,
  restaurants: [],
  menuItems: [],
  login: () => set({ isAuthenticated: true }),
  logout: () => {
    setMobileAuthToken(null);
    set({ isAuthenticated: false });
  },
  loginWithApi: async (email, password) => {
    try {
      const res = await mobileApi.login(email, password);
      if (res.session?.accessToken) {
        setMobileAuthToken(res.session.accessToken);
      }
      set({ isAuthenticated: true });
      return true;
    } catch {
      return false;
    }
  },
  hydrateFromApi: async (restaurantId) => {
    try {
      const apiRestaurants = await mobileApi.getPublicServiceableRestaurants();
      const restaurants = apiRestaurants.map(mapApiRestaurantToTenant);
      set({ restaurants });
      const targetId = restaurantId ?? apiRestaurants[0]?.id;
      if (targetId) {
        setMobileTenantId(apiRestaurants[0]?.tenantId ?? targetId);
        const categories = await mobileApi.getRestaurantMenu(targetId);
        const menuItems = categories.flatMap((cat) =>
          cat.items.map((item) =>
            mapApiMenuItemToMenuItem(item, (cat.name as SharedMenuItem['category']) || 'Mains'),
          ),
        );
        set({ menuItems });
      }
    } catch {
      // Offline or API unavailable; keep local mock data
    }
  },

  addToCart: (item) =>
    set((state) => {
      const existing = state.cart.find((c) => c.menuItemId === item.menuItemId);
      if (existing) {
        return {
          cart: state.cart.map((c) =>
            c.menuItemId === item.menuItemId
              ? { ...c, quantity: c.quantity + item.quantity }
              : c
          ),
        };
      }
      return { cart: [...state.cart, { ...item, id: Math.random().toString() }] };
    }),

  removeFromCart: (id) =>
    set((state) => ({ cart: state.cart.filter((c) => c.id !== id) })),

  updateQuantity: (id, quantity) =>
    set((state) => ({
      cart: state.cart.map((c) => (c.id === id ? { ...c, quantity } : c)),
    })),

  clearCart: () => set({ cart: [] }),
  cartTotal: () => get().cart.reduce((total, item) => total + item.price * item.quantity, 0),
  cartCount: () => get().cart.reduce((count, item) => count + item.quantity, 0),

  orders: [],
  activeOrderId: null,
  loyaltyPoints: 0,
  lifetimeLoyaltyPoints: 0,
  redeemedRewards: [],

  redeemReward: (rewardId) => {
    const reward = LOYALTY_REWARDS.find((item) => item.id === rewardId);
    if (!reward || get().loyaltyPoints < reward.pointsCost) return false;

    set((state) => ({
      loyaltyPoints: state.loyaltyPoints - reward.pointsCost,
      redeemedRewards: [
        {
          ...reward,
          redeemedAt: new Date().toISOString(),
          usesRemaining: reward.benefit === 'free-delivery' ? 3 : 1,
        },
        ...state.redeemedRewards,
      ],
    }));
    return true;
  },

  placeOrder: (details) => {
    const rider = RIDERS[Math.floor(Math.random() * RIDERS.length)];
    const now = new Date();
    const etaDate = new Date(now.getTime() + 20 * 60000);
    const redeemedReward = get().redeemedRewards.find(
      (reward) => reward.id === details.redeemedRewardId && reward.usesRemaining > 0
    );
    const order: Order = {
      id: Math.random().toString(36).substring(2, 10).toUpperCase(),
      orderNumber: 'ORD-' + Math.random().toString(36).substring(2, 8).toUpperCase(),
      tenantName: 'Umunthuhub Kitchen',
      items: [
        ...details.items.map((i) => ({ name: i.name, quantity: i.quantity, price: i.price })),
        ...(details.rewardItem
          ? [{ name: details.rewardItem.name, quantity: 1, price: 0 }]
          : []),
      ],
      subtotal: details.subtotal,
      deliveryFee: details.deliveryFee,
      tax: details.tax,
      tip: details.tip,
      discount: details.discount,
      total: details.total,
      status: 'incoming',
      paymentMethod: details.paymentMethod,
      address: details.address,
      recipientName: details.recipientName,
      recipientPhone: details.recipientPhone,
      deliveryInstructions: details.deliveryInstructions,
      rewardCode: redeemedReward?.promoCode,
      estimatedDeliveryTime: etaDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      placedAt: now.toISOString(),
      riderName: rider.name,
      riderRating: rider.rating,
      riderVehicle: rider.vehicle,
    };
    set((state) => ({
      orders: [order, ...state.orders],
      activeOrderId: order.id,
      cart: [],
      redeemedRewards: state.redeemedRewards.map((reward) =>
        reward.id === redeemedReward?.id
          ? {
              ...reward,
              usesRemaining: reward.usesRemaining - 1,
              usedAt: reward.usesRemaining === 1 ? now.toISOString() : undefined,
            }
          : reward
      ),
    }));
    const targetRestaurantId = get().restaurants[0]?.id;
    if (targetRestaurantId) {
      void mobileApi
        .createOrder({
          restaurantId: targetRestaurantId,
          items: details.items.map((i) => ({
            menuItemId: i.menuItemId,
            quantity: i.quantity,
          })),
          deliveryAddress: { addressLine1: details.address, country: 'MW' },
        })
        .catch(() => undefined);
    }
    return order;
  },

  advanceOrderStatus: (orderId) => {
    const statuses: OrderStatus[] = ['incoming', 'cooking', 'ready', 'picked_up', 'delivered'];
    set((state) => {
      const order = state.orders.find((item) => item.id === orderId);
      if (!order) return state;

      const currentStatusIndex = statuses.indexOf(order.status);
      if (currentStatusIndex < 0 || currentStatusIndex >= statuses.length - 1) return state;

      const nextStatus = statuses[currentStatusIndex + 1];
      const pointsEarned = nextStatus === 'delivered' ? Math.round(order.total * 10) : 0;

      return {
        orders: state.orders.map((item) =>
          item.id === orderId ? { ...item, status: nextStatus } : item
        ),
        loyaltyPoints: state.loyaltyPoints + pointsEarned,
        lifetimeLoyaltyPoints: state.lifetimeLoyaltyPoints + pointsEarned,
      };
    });
  },
}));
