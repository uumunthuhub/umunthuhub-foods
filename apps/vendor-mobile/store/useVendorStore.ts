import { create } from 'zustand';
import type { MenuItem, Order, OrderStatus } from '@umunthuhub/shared-types';

interface VendorState {
  isAcceptingOrders: boolean;
  orders: Order[];
  menuItems: MenuItem[];
  toggleOrderAvailability: () => void;
  advanceOrder: (orderId: string) => void;
  toggleMenuStock: (menuItemId: string) => void;
}

const tenantId = 'tenant-green-bistro';
const tenantName = 'Green Bowl Kitchen';
const tenantAddress = '18 Victoria Avenue, Blantyre';

const initialOrders: Order[] = [
  {
    id: 'vendor-order-1042',
    orderNumber: 'ORD-1042',
    tenantId,
    tenantName,
    tenantAddress,
    customerName: 'Thoko Banda',
    customerPhone: '+265 888 555 014',
    customerEmail: 'thoko@example.com',
    deliveryAddress: '12 Chileka Road, Blantyre',
    items: [
      { menuItemId: 'menu-quinoa', name: 'Quinoa Salad', quantity: 1, price: 10500 },
      { menuItemId: 'menu-juice', name: 'Fresh Citrus Juice', quantity: 2, price: 3750 },
    ],
    subtotal: 18000,
    deliveryFee: 2500,
    serviceFee: 0,
    discount: 0,
    tip: 1500,
    total: 22000,
    status: 'incoming',
    paymentMethod: 'cash',
    createdAt: new Date(Date.now() - 3 * 60_000).toISOString(),
    estimatedDeliveryTime: '25 min',
    deliveryNotes: 'Please pack the dressing separately.',
  },
  {
    id: 'vendor-order-1043',
    orderNumber: 'ORD-1043',
    tenantId,
    tenantName,
    tenantAddress,
    customerName: 'Peter Mbewe',
    customerPhone: '+265 999 555 206',
    customerEmail: 'peter@example.com',
    deliveryAddress: '45 Glyn Jones Road, Blantyre',
    items: [
      { menuItemId: 'menu-bowl', name: 'Roasted Veggie Bowl', quantity: 1, price: 14500 },
    ],
    subtotal: 14500,
    deliveryFee: 2500,
    serviceFee: 0,
    discount: 0,
    tip: 0,
    total: 17000,
    status: 'cooking',
    paymentMethod: 'card',
    createdAt: new Date(Date.now() - 11 * 60_000).toISOString(),
    estimatedDeliveryTime: '20 min',
  },
  {
    id: 'vendor-order-1041',
    orderNumber: 'ORD-1041',
    tenantId,
    tenantName,
    tenantAddress,
    customerName: 'Lindiwe Phiri',
    customerPhone: '+265 881 400 320',
    customerEmail: 'lindiwe@example.com',
    deliveryAddress: '6 Victoria Avenue, Blantyre',
    items: [
      { menuItemId: 'menu-toast', name: 'Avocado Toast', quantity: 2, price: 9000 },
    ],
    subtotal: 18000,
    deliveryFee: 2000,
    serviceFee: 0,
    discount: 0,
    tip: 1000,
    total: 21000,
    status: 'ready',
    paymentMethod: 'apple_pay',
    createdAt: new Date(Date.now() - 19 * 60_000).toISOString(),
    estimatedDeliveryTime: 'Ready for pickup',
  },
];

const initialMenuItems: MenuItem[] = [
  {
    id: 'menu-quinoa',
    tenantId,
    name: 'Quinoa Salad',
    description: 'Quinoa, greens, tomato, avocado, lemon dressing.',
    price: 10500,
    category: 'Mains',
    image: '',
    isVeg: true,
    inStock: true,
    prepTimeMinutes: 12,
  },
  {
    id: 'menu-juice',
    tenantId,
    name: 'Fresh Citrus Juice',
    description: 'Freshly squeezed seasonal citrus juice.',
    price: 3750,
    category: 'Beverages',
    image: '',
    isVeg: true,
    inStock: true,
    prepTimeMinutes: 3,
  },
  {
    id: 'menu-bowl',
    tenantId,
    name: 'Roasted Veggie Bowl',
    description: 'Roasted seasonal vegetables with herbed grains.',
    price: 14500,
    category: 'Mains',
    image: '',
    isVeg: true,
    inStock: true,
    prepTimeMinutes: 15,
  },
  {
    id: 'menu-toast',
    tenantId,
    name: 'Avocado Toast',
    description: 'Sourdough with smashed avocado and microgreens.',
    price: 9000,
    category: 'Starters',
    image: '',
    isVeg: true,
    inStock: false,
    prepTimeMinutes: 8,
  },
];

const nextOrderStatus: Partial<Record<OrderStatus, OrderStatus>> = {
  incoming: 'cooking',
  accepted: 'cooking',
  cooking: 'ready',
  ready: 'picked_up',
};

export const useVendorStore = create<VendorState>((set) => ({
  isAcceptingOrders: true,
  orders: initialOrders,
  menuItems: initialMenuItems,
  toggleOrderAvailability: () =>
    set((state) => ({ isAcceptingOrders: !state.isAcceptingOrders })),
  advanceOrder: (orderId) =>
    set((state) => ({
      orders: state.orders.map((order) => {
        const status = nextOrderStatus[order.status];
        if (order.id !== orderId || !status) return order;

        const updatedOrder: Order = { ...order, status };
        if (status === 'cooking') updatedOrder.cookingStartedAt = new Date().toISOString();
        if (status === 'ready') updatedOrder.readyAt = new Date().toISOString();
        if (status === 'picked_up') updatedOrder.pickedUpAt = new Date().toISOString();
        return updatedOrder;
      }),
    })),
  toggleMenuStock: (menuItemId) =>
    set((state) => ({
      menuItems: state.menuItems.map((item) =>
        item.id === menuItemId ? { ...item, inStock: !item.inStock } : item
      ),
    })),
}));
