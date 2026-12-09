'use client';

import React from 'react';
import { useApp } from '../../context/AppContext';
import { Receipt, Clock, ChevronRight, Package } from 'lucide-react';

export const OrdersView: React.FC = () => {
  const {
    orders,
    setActiveOrder,
    setCustomerTab,
    themeMode
  } = useApp();

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'delivered':
        return 'text-[#00ae81]';
      case 'cancelled':
        return 'text-[#ba1a1a]';
      case 'incoming':
      case 'cooking':
      case 'ready':
      case 'picked_up':
        return 'text-[#ab3500]';
      default:
        return 'text-[#594139]';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'incoming':
        return 'Order Received';
      case 'cooking':
        return 'Preparing';
      case 'ready':
        return 'Ready for Pickup';
      case 'picked_up':
        return 'On the Way';
      case 'delivered':
        return 'Delivered';
      case 'cancelled':
        return 'Cancelled';
      default:
        return status;
    }
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className={`font-heading font-extrabold text-2xl sm:text-3xl ${
            themeMode === 'warm' ? 'text-[#3d2b1f]' :
            themeMode === 'dark' ? 'text-[#f5f5f5]' :
            'text-[#1a1c1c]'
          }`}>
            My Orders
          </h1>
          <p className={`text-xs mt-0.5 ${
            themeMode === 'warm' ? 'text-[#6b5a4a]' :
            themeMode === 'dark' ? 'text-[#c4c4c4]' :
            'text-[#594139]'
          }`}>
            View your order history and track active deliveries
          </p>
        </div>
      </div>

      {/* Orders List */}
      {orders.length === 0 ? (
        <div className={`text-center py-16 glass-panel rounded-3xl p-8 border space-y-4 ${
          themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
          themeMode === 'dark' ? 'border-white/20' :
          'border-[#e1bfb5]/50'
        }`}>
          <Receipt className="w-12 h-12" />
          <h2 className={`font-heading font-extrabold text-lg ${
            themeMode === 'warm' ? 'text-[#3d2b1f]' :
            themeMode === 'dark' ? 'text-[#f5f5f5]' :
            'text-[#1a1c1c]'
          }`}>No Orders Yet</h2>
          <p className={`text-xs ${
            themeMode === 'warm' ? 'text-[#6b5a4a]' :
            themeMode === 'dark' ? 'text-[#c4c4c4]' :
            'text-[#594139]'
          }`}>Start ordering delicious food from our partner restaurants!</p>
          <button
            onClick={() => setCustomerTab('home')}
            className="px-5 py-2 rounded-xl glass-button-primary text-xs font-bold"
          >
            Browse Restaurants
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className={`glass-panel rounded-2xl p-5 border cursor-pointer transition-all hover:shadow-lg ${
                themeMode === 'warm' ? 'border-[#d4c4b8]/50 hover:border-[#ab3500]/30' :
                themeMode === 'dark' ? 'border-white/20 hover:border-white/40' :
                'border-[#e1bfb5]/50 hover:border-[#ab3500]/30'
              }`}
              onClick={() => {
                setActiveOrder(order);
                setCustomerTab('tracking');
              }}
            >
              {/* Order Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className={`font-heading font-bold text-sm ${
                      themeMode === 'warm' ? 'text-[#3d2b1f]' :
                      themeMode === 'dark' ? 'text-[#f5f5f5]' :
                      'text-[#1a1c1c]'
                    }`}>
                      {order.tenantName}
                    </h3>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      order.status === 'delivered' ? 'bg-[#00ae81]/15 text-[#00ae81]' :
                      order.status === 'cancelled' ? 'bg-[#ba1a1a]/15 text-[#ba1a1a]' :
                      'bg-[#ab3500]/15 text-[#ab3500]'
                    }`}>
                      {getStatusLabel(order.status)}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      order.paymentStatus === 'captured'
                        ? 'bg-[#00ae81]/15 text-[#006c4f]'
                        : order.paymentStatus === 'failed' || order.paymentStatus === 'cancelled'
                          ? 'bg-[#ba1a1a]/15 text-[#ba1a1a]'
                          : 'bg-[#24619d]/15 text-[#24619d]'
                    }`}>
                      {order.paymentMethod.toUpperCase()} • {(order.paymentStatus ?? 'pending').toUpperCase()}
                    </span>
                  </div>
                  <p className={`text-[10px] ${
                    themeMode === 'warm' ? 'text-[#6b5a4a]' :
                    themeMode === 'dark' ? 'text-[#c4c4c4]' :
                    'text-[#8d7168]'
                  }`}>
                    {order.orderNumber} • {formatDate(order.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`font-heading font-bold text-sm ${
                    themeMode === 'warm' ? 'text-[#3d2b1f]' :
                    themeMode === 'dark' ? 'text-[#f5f5f5]' :
                    'text-[#1a1c1c]'
                  }`}>
                    ${order.total.toFixed(2)}
                  </p>
                  <p className={`text-[10px] ${
                    themeMode === 'warm' ? 'text-[#6b5a4a]' :
                    themeMode === 'dark' ? 'text-[#c4c4c4]' :
                    'text-[#8d7168]'
                  }`}>
                    {order.items.length} item{order.items.length !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              {/* Order Items Preview */}
              <div className={`flex flex-wrap gap-1.5 mb-3 ${
                themeMode === 'warm' ? 'border-t border-[#d4c4b8]/30 pt-3' :
                themeMode === 'dark' ? 'border-t border-white/20 pt-3' :
                'border-t border-[#e1bfb5]/30 pt-3'
              }`}>
                {order.items.slice(0, 3).map((item, idx) => (
                  <span
                    key={idx}
                    className={`text-[10px] px-2 py-1 rounded-lg ${
                      themeMode === 'warm' ? 'bg-[#f5ede4] text-[#6b5a4a]' :
                      themeMode === 'dark' ? 'bg-[#2e302f] text-[#c4c4c4]' :
                      'bg-[#f3f3f3] text-[#594139]'
                    }`}
                  >
                    {item.quantity}x {item.name}
                  </span>
                ))}
                {order.items.length > 3 && (
                  <span className={`text-[10px] px-2 py-1 rounded-lg ${
                    themeMode === 'warm' ? 'bg-[#f5ede4] text-[#6b5a4a]' :
                    themeMode === 'dark' ? 'bg-[#2e302f] text-[#c4c4c4]' :
                    'bg-[#f3f3f3] text-[#594139]'
                  }`}>
                    +{order.items.length - 3} more
                  </span>
                )}
              </div>

              {/* Action Button */}
              <div className="flex items-center justify-between">
                <p className={`text-[10px] ${
                  themeMode === 'warm' ? 'text-[#6b5a4a]' :
                  themeMode === 'dark' ? 'text-[#c4c4c4]' :
                  'text-[#8d7168]'
                }`}>
                  {order.status !== 'delivered' && order.status !== 'cancelled' ? (
                    <>
                      <Clock className="w-3 h-3 inline mr-1" />
                      Est. {order.estimatedDeliveryTime}
                    </>
                  ) : (
                    order.status === 'delivered' ? 'Successfully delivered' : 'Order cancelled'
                  )}
                </p>
                {order.status !== 'delivered' && order.status !== 'cancelled' && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveOrder(order);
                      setCustomerTab('tracking');
                    }}
                    className={`text-[10px] font-bold px-3 py-1.5 rounded-lg transition-colors ${
                      themeMode === 'warm' ? 'bg-[#ab3500] text-white hover:bg-[#8a2a00]' :
                      themeMode === 'dark' ? 'bg-[#ab3500] text-white hover:bg-[#8a2a00]' :
                      'bg-[#ab3500] text-white hover:bg-[#8a2a00]'
                    }`}
                  >
                    Track Order
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
