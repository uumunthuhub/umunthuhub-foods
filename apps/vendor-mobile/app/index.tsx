import { useState } from 'react';
import {
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bike,
  Check,
  ChefHat,
  CircleAlert,
  Clock3,
  PackageCheck,
  Store,
  Utensils,
} from 'lucide-react-native';
import type { Order, OrderStatus } from '@umunthuhub/shared-types';
import { useVendorStore } from '../store/useVendorStore';

type VendorTab = 'dashboard' | 'kitchen' | 'menu';
type KitchenFilter = 'active' | 'incoming' | 'cooking' | 'ready';

const orderStatusLabel: Record<OrderStatus, string> = {
  incoming: 'Incoming',
  accepted: 'Accepted',
  cooking: 'Preparing',
  ready: 'Ready for pickup',
  picked_up: 'With courier',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const nextAction: Partial<Record<OrderStatus, string>> = {
  incoming: 'Start preparing',
  accepted: 'Start preparing',
  cooking: 'Mark ready for pickup',
  ready: 'Confirm courier pickup',
};

function formatCurrency(value: number) {
  return `MWK ${value.toLocaleString()}`;
}

export default function VendorDashboard() {
  const {
    isAcceptingOrders,
    orders,
    menuItems,
    toggleOrderAvailability,
    advanceOrder,
    toggleMenuStock,
  } = useVendorStore();
  const [tab, setTab] = useState<VendorTab>('dashboard');
  const [filter, setFilter] = useState<KitchenFilter>('active');
  const dark = useColorScheme() === 'dark';
  const background = dark ? '#111312' : '#f7f7f5';
  const surface = dark ? '#202321' : '#ffffff';
  const border = dark ? '#343936' : '#e8e9e6';
  const primary = dark ? '#f5f5f5' : '#18201b';
  const secondary = dark ? '#b7c0ba' : '#657069';
  const activeOrders = orders.filter(
    (order) => !['picked_up', 'delivered', 'cancelled'].includes(order.status)
  );
  const incomingCount = activeOrders.filter((order) => order.status === 'incoming').length;
  const completedOrders = orders.filter((order) => order.status === 'picked_up' || order.status === 'delivered');
  const grossSales = completedOrders.reduce((sum, order) => sum + order.subtotal, 0);

  const kitchenOrders = activeOrders.filter((order) =>
    filter === 'active' ? true : order.status === filter
  );

  const advanceLabel = (order: Order) => nextAction[order.status];

  const renderOrder = (order: Order) => (
    <View
      key={order.id}
      style={{
        backgroundColor: surface,
        borderColor: order.status === 'incoming' ? '#e55454' : border,
        borderWidth: 1,
        borderRadius: 18,
        padding: 16,
        marginBottom: 12,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <View>
          <Text style={{ color: primary, fontWeight: '900', fontSize: 16 }}>{order.orderNumber}</Text>
          <Text style={{ color: secondary, fontSize: 11, marginTop: 3 }}>
            {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
        <View style={{
          backgroundColor: order.status === 'incoming' ? '#ffdad6' : dark ? '#343936' : '#f0f2ef',
          borderRadius: 20,
          paddingHorizontal: 10,
          paddingVertical: 6,
          alignSelf: 'flex-start',
        }}>
          <Text style={{ color: order.status === 'incoming' ? '#a82a24' : primary, fontWeight: '800', fontSize: 10 }}>
            {orderStatusLabel[order.status].toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={{ borderTopColor: border, borderTopWidth: 1, marginTop: 12, paddingTop: 12 }}>
        <Text style={{ color: primary, fontWeight: '800', fontSize: 13 }}>{order.customerName}</Text>
        <Text style={{ color: secondary, fontSize: 12, marginTop: 3 }}>{order.deliveryAddress}</Text>
      </View>

      <View style={{ backgroundColor: dark ? '#292e2b' : '#f4f6f3', borderRadius: 12, padding: 12, marginTop: 12 }}>
        {order.items.map((item) => (
          <View key={item.menuItemId} style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 7 }}>
            <Text style={{ color: '#ed6b24', fontWeight: '900', width: 30 }}>{item.quantity}×</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: primary, fontSize: 12, fontWeight: '700' }}>{item.name}</Text>
              {item.specialInstructions ? (
                <Text style={{ color: '#ab3500', fontSize: 11, marginTop: 3 }}>
                  Note: {item.specialInstructions}
                </Text>
              ) : null}
            </View>
          </View>
        ))}
        {order.deliveryNotes ? (
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
            <CircleAlert size={14} color="#ed6b24" />
            <Text style={{ color: secondary, fontSize: 11, flex: 1 }}>{order.deliveryNotes}</Text>
          </View>
        ) : null}
      </View>

      {advanceLabel(order) ? (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => advanceOrder(order.id)}
          style={{ backgroundColor: '#ed6b24', borderRadius: 12, padding: 13, alignItems: 'center', marginTop: 12 }}
        >
          <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>{advanceLabel(order)}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );

  const tabItems: { id: VendorTab; label: string }[] = [
    { id: 'dashboard', label: 'Overview' },
    { id: 'kitchen', label: `Kitchen${incomingCount ? ` (${incomingCount})` : ''}` },
    { id: 'menu', label: 'Menu stock' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: background }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: primary, fontSize: 25, fontWeight: '900' }}>Vendor Hub</Text>
            <Text style={{ color: secondary, fontSize: 13, marginTop: 3 }}>Green Bowl Kitchen · Blantyre</Text>
          </View>
          <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: '#ed6b24', alignItems: 'center', justifyContent: 'center' }}>
            <Store size={23} color="#fff" />
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: surface, borderColor: border, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: primary, fontWeight: '800', fontSize: 13 }}>
              {isAcceptingOrders ? 'Accepting orders' : 'Orders paused'}
            </Text>
            <Text style={{ color: secondary, fontSize: 11, marginTop: 3 }}>
              {isAcceptingOrders ? 'Customers can place new orders' : 'New orders are temporarily disabled'}
            </Text>
          </View>
          <Switch
            value={isAcceptingOrders}
            onValueChange={toggleOrderAvailability}
            trackColor={{ false: '#777', true: '#13834b' }}
            thumbColor="#fff"
            accessibilityLabel="Toggle order availability"
          />
        </View>

        <View style={{ flexDirection: 'row', gap: 9, marginBottom: 18 }}>
          <View style={{ flex: 1, backgroundColor: surface, borderColor: border, borderWidth: 1, borderRadius: 16, padding: 13 }}>
            <PackageCheck size={18} color="#ed6b24" />
            <Text style={{ color: primary, fontSize: 20, fontWeight: '900', marginTop: 8 }}>{activeOrders.length}</Text>
            <Text style={{ color: secondary, fontSize: 10, marginTop: 2 }}>Active tickets</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: surface, borderColor: border, borderWidth: 1, borderRadius: 16, padding: 13 }}>
            <Clock3 size={18} color="#4b84d6" />
            <Text style={{ color: primary, fontSize: 20, fontWeight: '900', marginTop: 8 }}>{incomingCount}</Text>
            <Text style={{ color: secondary, fontSize: 10, marginTop: 2 }}>New orders</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: surface, borderColor: border, borderWidth: 1, borderRadius: 16, padding: 13 }}>
            <Utensils size={18} color="#13834b" />
            <Text style={{ color: primary, fontSize: 15, fontWeight: '900', marginTop: 8 }}>{formatCurrency(grossSales)}</Text>
            <Text style={{ color: secondary, fontSize: 10, marginTop: 2 }}>Demo gross sales</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', backgroundColor: dark ? '#202321' : '#e9ece8', borderRadius: 14, padding: 4, marginBottom: 18 }}>
          {tabItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === item.id }}
              onPress={() => setTab(item.id)}
              style={{ flex: 1, backgroundColor: tab === item.id ? surface : 'transparent', borderRadius: 11, paddingVertical: 11, alignItems: 'center' }}
            >
              <Text style={{ color: tab === item.id ? primary : secondary, fontSize: 11, fontWeight: '800' }}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === 'dashboard' ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <ChefHat size={20} color="#ed6b24" />
              <Text style={{ color: primary, fontWeight: '900', fontSize: 18 }}>Kitchen queue</Text>
            </View>
            {activeOrders.length ? activeOrders.map(renderOrder) : (
              <View style={{ backgroundColor: surface, borderRadius: 18, padding: 24, alignItems: 'center' }}>
                <Check size={28} color="#13834b" />
                <Text style={{ color: primary, fontWeight: '800', marginTop: 8 }}>Kitchen queue is clear</Text>
              </View>
            )}
          </>
        ) : null}

        {tab === 'kitchen' ? (
          <>
            <View style={{ flexDirection: 'row', gap: 7, marginBottom: 14 }}>
              {(['active', 'incoming', 'cooking', 'ready'] as const).map((value) => (
                <TouchableOpacity
                  key={value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filter === value }}
                  onPress={() => setFilter(value)}
                  style={{ backgroundColor: filter === value ? '#ed6b24' : surface, borderColor: filter === value ? '#ed6b24' : border, borderWidth: 1, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 18 }}
                >
                  <Text style={{ color: filter === value ? '#fff' : secondary, fontWeight: '800', fontSize: 10, textTransform: 'capitalize' }}>
                    {value}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {kitchenOrders.length ? kitchenOrders.map(renderOrder) : (
              <View style={{ backgroundColor: surface, borderRadius: 18, padding: 24, alignItems: 'center' }}>
                <Check size={28} color="#13834b" />
                <Text style={{ color: primary, fontWeight: '800', marginTop: 8 }}>No {filter === 'active' ? '' : filter} tickets</Text>
              </View>
            )}
          </>
        ) : null}

        {tab === 'menu' ? (
          <>
            <Text style={{ color: primary, fontWeight: '900', fontSize: 18, marginBottom: 12 }}>Menu availability</Text>
            {menuItems.map((item) => (
              <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: surface, borderColor: border, borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 9 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: primary, fontSize: 13, fontWeight: '800' }}>{item.name}</Text>
                  <Text style={{ color: secondary, fontSize: 11, marginTop: 3 }}>
                    {item.category} · {formatCurrency(item.price)}
                  </Text>
                </View>
                <Text style={{ color: item.inStock ? '#13834b' : '#b54747', fontSize: 10, fontWeight: '900', marginRight: 2 }}>
                  {item.inStock ? 'IN STOCK' : 'SOLD OUT'}
                </Text>
                <Switch
                  value={item.inStock}
                  onValueChange={() => toggleMenuStock(item.id)}
                  trackColor={{ false: '#777', true: '#13834b' }}
                  thumbColor="#fff"
                  accessibilityLabel={`Toggle stock for ${item.name}`}
                />
              </View>
            ))}
          </>
        ) : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14 }}>
          <Bike size={14} color={secondary} />
          <Text style={{ color: secondary, fontSize: 11 }}>Vendor demo · Local data, no live order sync</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
