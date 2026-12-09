'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useApp } from '../../context/AppContext';

export const OrderTrackingView: React.FC = () => {
  const {
    activeOrder,
    setCustomerTab,
    showToast,
    orders,
    setActiveOrder,
    setPersona,
    setVendorTab,
    cancelOrder,
    verifyOrderPayment,
    themeMode
  } = useApp();

  const [etaMinutes, setEtaMinutes] = useState(18);
  const [isCallingRider, setIsCallingRider] = useState(false);
  const [isCallConnected, setIsCallConnected] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [chatMessage, setChatMessage] = useState('');
  const [chatHistory, setChatHistory] = useState([
    { sender: 'rider', text: 'Hi! I have just arrived at the restaurant. Will head your way as soon as the kitchen seals the bag!', time: '11:46 AM' }
  ]);
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Fallback to latest order if none active
  const order = activeOrder || orders[0];

  useEffect(() => {
    const timer = setInterval(() => {
      setEtaMinutes(prev => (prev > 2 ? prev - 1 : 2));
    }, 25000);
    return () => clearInterval(timer);
  }, []);

  // Call duration timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isCallConnected) {
      interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isCallConnected]);

  const formatCallDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!order) {
    return (
      <div className={`text-center py-20 glass-panel rounded-3xl p-8 border space-y-4 max-w-md mx-auto ${
        themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
        themeMode === 'dark' ? 'border-white/20' :
        'border-[#e1bfb5]/50'
      }`}>
        <span className={`material-symbols-outlined text-4xl ${
          themeMode === 'warm' ? 'text-[#6b5a4a]' :
          themeMode === 'dark' ? 'text-[#c4c4c4]' :
          'text-[#8d7168]'
        }`}>local_shipping</span>
        <h2 className={`font-heading font-extrabold text-lg ${
          themeMode === 'warm' ? 'text-[#3d2b1f]' :
          themeMode === 'dark' ? 'text-[#f5f5f5]' :
          'text-[#1a1c1c]'
        }`}>No Active Orders</h2>
        <p className={`text-xs ${
          themeMode === 'warm' ? 'text-[#6b5a4a]' :
          themeMode === 'dark' ? 'text-[#c4c4c4]' :
          'text-[#594139]'
        }`}>You don&apos;t have any active deliveries at the moment.</p>
        <button
          onClick={() => setCustomerTab('home')}
          className="px-5 py-2 rounded-xl glass-button-primary text-xs font-bold"
        >
          Order Food Now
        </button>
      </div>
    );
  }

  const steps = [
    { key: 'incoming', label: 'Order Received', icon: 'receipt_long', desc: 'Kitchen is checking ticket' },
    { key: 'cooking', label: 'Kitchen Preparing', icon: 'skillet', desc: 'Chef crafting fresh dishes' },
    { key: 'ready', label: 'Ready for Pickup', icon: 'inventory_2', desc: 'Sealed & bagged at counter' },
    { key: 'picked_up', label: 'Courier On Route', icon: 'two_wheeler', desc: 'Rider is speeding your way' },
    { key: 'delivered', label: 'Order Delivered', icon: 'check_circle', desc: 'Enjoy your meal!' },
  ];

  const getStepIndex = (status: string) => {
    switch (status) {
      case 'incoming': return 0;
      case 'cooking': return 1;
      case 'ready': return 2;
      case 'picked_up': return 3;
      case 'delivered': return 4;
      default: return 1;
    }
  };

  const currentStepIdx = getStepIndex(order.status);

  const handleSendRiderChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMessage.trim()) return;
    setChatHistory(prev => [
      ...prev,
      { sender: 'customer', text: chatMessage, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
    ]);
    setChatMessage('');
    showToast('Message Sent', 'Rider notified on their heads-up display', 'info');

    setTimeout(() => {
      setChatHistory(prev => [
        ...prev,
        { sender: 'rider', text: 'Got it! Following your delivery instructions carefully.', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
      ]);
    }, 1800);
  };

  return (
    <div className="space-y-6 pb-20">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className={`font-heading font-extrabold text-2xl sm:text-3xl ${
              themeMode === 'warm' ? 'text-[#3d2b1f]' :
              themeMode === 'dark' ? 'text-[#f5f5f5]' :
              'text-[#1a1c1c]'
            }`}>
              Live Order Tracking
            </span>
            <span className={`px-2.5 py-1 rounded-xl text-[#ab3500] text-xs font-mono font-extrabold border ${
              themeMode === 'warm' ? 'bg-[#ff6b35]/15 border-[#d4c4b8]' :
              themeMode === 'dark' ? 'bg-[#ff6b35]/15 border-white/30' :
              'bg-[#ff6b35]/15 border-[#e1bfb5]'
            }`}>
              {order.orderNumber}
            </span>
          </div>
          <p className={`text-xs mt-0.5 ${
            themeMode === 'warm' ? 'text-[#6b5a4a]' :
            themeMode === 'dark' ? 'text-[#c4c4c4]' :
            'text-[#594139]'
          }`}>
            Ordered from <span className={`font-bold ${
              themeMode === 'warm' ? 'text-[#3d2b1f]' :
              themeMode === 'dark' ? 'text-[#f5f5f5]' :
              'text-[#1a1c1c]'
            }`}>{order.tenantName}</span> • Estimated Delivery: <span className="font-bold text-[#006c4f]">{order.estimatedDeliveryTime}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCustomerTab('home')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              themeMode === 'warm' ? 'bg-[#fffbf7] hover:bg-[#f5ede4] border-[#d4c4b8]/60 text-[#6b5a4a]' :
              themeMode === 'dark' ? 'bg-[#242625] hover:bg-[#2e302f] border-white/20 text-[#c4c4c4]' :
              'bg-white hover:bg-[#f3f3f3] border-[#e1bfb5]/60 text-[#594139]'
            }`}
          >
            Order More
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Progress Stepper & Live Simulated Map */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Status Stepper Card */}
          <div className={`glass-panel rounded-3xl p-5 sm:p-6 border space-y-6 ${
            themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
            themeMode === 'dark' ? 'border-white/20' :
            'border-[#e1bfb5]/50'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#00ae81] animate-ping" />
                <span className={`font-heading font-extrabold text-sm uppercase tracking-wider ${
                  themeMode === 'warm' ? 'text-[#3d2b1f]' :
                  themeMode === 'dark' ? 'text-[#f5f5f5]' :
                  'text-[#1a1c1c]'
                }`}>
                  {order.status.replace('_', ' ')}
                </span>
              </div>
              <div className="text-right">
                <span className={`text-xs ${
                  themeMode === 'warm' ? 'text-[#6b5a4a]' :
                  themeMode === 'dark' ? 'text-[#c4c4c4]' :
                  'text-[#8d7168]'
                }`}>Estimated Arrival</span>
                <p className="font-heading font-extrabold text-base text-[#ab3500]">
                  {order.status === 'delivered' ? 'Delivered 🎉' : `In ${etaMinutes} mins`}
                </p>
              </div>
            </div>

            {/* Stepper Bar */}
            <div className="relative">
              <div className={`overflow-hidden h-2 mb-4 text-xs flex rounded-full ${
                themeMode === 'warm' ? 'bg-[#e9ddcf]' :
                themeMode === 'dark' ? 'bg-[#383a39]' :
                'bg-[#eeeeee]'
              }`}>
                <div 
                  style={{ width: `${((currentStepIdx + 1) / steps.length) * 100}%` }}
                  className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-linear-to-r from-[#ff6b35] to-[#ab3500] transition-all duration-500"
                />
              </div>

              <div className="grid grid-cols-5 gap-1">
                {steps.map((step, idx) => {
                  const isCompleted = idx <= currentStepIdx;
                  const isCurrent = idx === currentStepIdx;
                  return (
                    <div key={step.key} className="text-center space-y-1">
                      <div className={`w-8 h-8 rounded-full mx-auto flex items-center justify-center transition-all ${
                        isCurrent 
                          ? 'bg-[#ab3500] text-white shadow-md shadow-[#ab3500]/30 scale-110' 
                          : isCompleted 
                            ? 'bg-[#00ae81] text-white' 
                            : 'bg-[#eeeeee] text-[#8d7168]'
                      }`}>
                        <span className="material-symbols-outlined text-[16px]">{step.icon}</span>
                      </div>
                      <p className={`text-[10px] font-bold leading-tight line-clamp-1 ${
                        isCurrent ? 'text-[#ab3500]' :
                        isCompleted ? (themeMode === 'warm' ? 'text-[#3d2b1f]' : themeMode === 'dark' ? 'text-[#f5f5f5]' : 'text-[#1a1c1c]') :
                        (themeMode === 'warm' ? 'text-[#6b5a4a]' : themeMode === 'dark' ? 'text-[#c4c4c4]' : 'text-[#8d7168]')
                      }`}>
                        {step.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interactive Simulated Live Map Container */}
          <div className={`glass-panel rounded-3xl p-5 border space-y-3 ${
            themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
            themeMode === 'dark' ? 'border-white/20' :
            'border-[#e1bfb5]/50'
          }`}>
            <div className="flex items-center justify-between">
              <h3 className={`font-heading font-bold text-xs flex items-center gap-1.5 ${
                themeMode === 'warm' ? 'text-[#3d2b1f]' :
                themeMode === 'dark' ? 'text-[#f5f5f5]' :
                'text-[#1a1c1c]'
              }`}>
                <span className="material-symbols-outlined text-[#24619d] text-[18px]">satellite_alt</span>
                GPS Live Dispatch Radar
              </h3>
              <span className="text-[10px] font-bold text-[#006c4f] bg-[#00ae81]/15 px-2 py-0.5 rounded-md">
                Telemetry Active
              </span>
            </div>

            {/* Simulated Map Canvas */}
            <div className={`relative h-64 sm:h-72 w-full rounded-2xl overflow-hidden border shadow-inner ${
              themeMode === 'warm' ? 'bg-[#e9ddcf] border-[#d4c4b8]/50' :
              themeMode === 'dark' ? 'bg-[#1a1c1c] border-white/20' :
              'bg-[#e8edf2] border-[#e1bfb5]/50'
            }`}>
              {/* Street grid background */}
              <div className={`absolute inset-0 bg-[linear-gradient(to_right,#cbd5e1_1px,transparent_1px),linear-gradient(to_bottom,#cbd5e1_1px,transparent_1px)] bg-size-[32px_32px] ${
                themeMode === 'dark' ? 'opacity-20' : 'opacity-40'
              }`} />
              
              {/* Route Line SVG */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                <path
                  d="M 60 70 Q 180 120 280 180 T 420 220"
                  fill="none"
                  stroke="#ab3500"
                  strokeWidth="4"
                  strokeDasharray="6 4"
                  className="animate-pulse"
                />
              </svg>

              {/* Restaurant Pin */}
              <div className="absolute top-12 left-10 flex flex-col items-center">
                <div className={`px-2 py-0.5 rounded shadow-md text-[9px] font-extrabold text-[#24619d] border whitespace-nowrap ${
                  themeMode === 'warm' ? 'bg-[#fffbf7] border-[#d4c4b8]' :
                  themeMode === 'dark' ? 'bg-[#242625] border-white/30' :
                  'bg-white border-[#e1bfb5]'
                }`}>
                  {order.tenantName}
                </div>
                <div className="w-8 h-8 rounded-full bg-[#24619d] text-white flex items-center justify-center shadow-md">
                  <span className="material-symbols-outlined text-[16px]">restaurant</span>
                </div>
              </div>

              {/* Rider Scooter Marker */}
              <div className="absolute top-32 left-1/2 -translate-x-1/2 flex flex-col items-center animate-soft-pulse">
                <div className="px-2.5 py-0.5 rounded-full bg-[#ab3500] text-white text-[10px] font-extrabold shadow-lg flex items-center gap-1">
                  <span>Leo V.</span>
                  <span className="text-[9px] opacity-80">(Yamaha Moped)</span>
                </div>
                <div className="relative mt-1">
                  <span className="absolute -inset-1 rounded-full bg-[#ff6b35]/40 animate-ping" />
                  <div className="w-9 h-9 rounded-full bg-linear-to-tr from-[#ff6b35] to-[#ab3500] text-white flex items-center justify-center shadow-xl border-2 border-white relative z-10">
                    <span className="material-symbols-outlined text-[18px]">two_wheeler</span>
                  </div>
                </div>
              </div>

              {/* Customer Delivery Pin */}
              <div className="absolute bottom-6 right-10 flex flex-col items-center">
                <div className={`px-2 py-0.5 rounded shadow-md text-[9px] font-extrabold text-[#006c4f] border whitespace-nowrap ${
                  themeMode === 'warm' ? 'bg-[#fffbf7] border-[#d4c4b8]' :
                  themeMode === 'dark' ? 'bg-[#242625] border-white/30' :
                  'bg-white border-[#e1bfb5]'
                }`}>
                  742 Evergreen Terrace (You)
                </div>
                <div className="w-8 h-8 rounded-full bg-[#006c4f] text-white flex items-center justify-center shadow-md">
                  <span className="material-symbols-outlined text-[16px]">home</span>
                </div>
              </div>

              {/* Map Floating Tools */}
              <div className={`absolute bottom-3 left-3 px-3 py-1.5 rounded-xl backdrop-blur-md text-[10px] font-bold shadow-md border flex items-center gap-2 ${
                themeMode === 'warm' ? 'bg-[#fffbf7]/90 text-[#3d2b1f] border-[#d4c4b8]/50' :
                themeMode === 'dark' ? 'bg-[#242625]/90 text-[#f5f5f5] border-white/20' :
                'bg-white/90 text-[#1a1c1c] border-[#e1bfb5]/50'
              }`}>
                <span className="w-2 h-2 rounded-full bg-[#00ae81]" />
                <span>Speed: 28 km/h • 1.4 km remaining</span>
              </div>
            </div>
          </div>

        </div>

        {/* Right Column: Courier Card & Itemized Receipt */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Courier Card */}
          <div className={`glass-panel rounded-3xl p-5 border space-y-4 ${
            themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
            themeMode === 'dark' ? 'border-white/20' :
            'border-[#e1bfb5]/50'
          }`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-bold uppercase tracking-wider ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#8d7168]'
              }`}>
                Assigned Delivery Partner
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#00ae81]/15 text-[#006c4f]">
                Umunthuhub Pro Silver
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <Image
                src={order.riderAvatar || "/umunthuhub-profile.png"}
                alt="Courier"
                width={56}
                height={56}
                className="w-14 h-14 rounded-2xl object-cover border-2 border-white shadow-md"
              />
              <div className="flex-1 min-w-0">
                <h4 className={`font-heading font-extrabold text-sm ${
                  themeMode === 'warm' ? 'text-[#3d2b1f]' :
                  themeMode === 'dark' ? 'text-[#f5f5f5]' :
                  'text-[#1a1c1c]'
                }`}>
                  {order.riderName || 'Grayson Comrade'}
                </h4>
                <div className={`flex items-center gap-1.5 text-xs mt-0.5 ${
                  themeMode === 'warm' ? 'text-[#6b5a4a]' :
                  themeMode === 'dark' ? 'text-[#c4c4c4]' :
                  'text-[#594139]'
                }`}>
                  <span className="material-symbols-outlined text-[14px] text-amber-500 fill-1">star</span>
                  <span className={`font-bold ${
                    themeMode === 'warm' ? 'text-[#3d2b1f]' :
                    themeMode === 'dark' ? 'text-[#f5f5f5]' :
                    'text-[#1a1c1c]'
                  }`}>{order.riderRating || 4.98}</span>
                  <span>• {order.riderVehicle || 'Yamaha E-Moped (UMN-582)'}</span>
                </div>
                <p className="text-[11px] text-[#006c4f] font-medium mt-0.5">
                  ✓ Temperature-controlled thermal bag verified
                </p>
              </div>
            </div>

            {/* Courier Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (isCallConnected) {
                    // End call
                    setIsCallConnected(false);
                    setCallDuration(0);
                    showToast('Call Ended', 'Call with courier ended', 'info');
                  } else if (!isCallingRider) {
                    // Start call
                    setIsCallingRider(true);
                    showToast('Calling Rider', 'Connecting encrypted line to courier Leo V...', 'info');
                    
                    // Simulate connecting after 2 seconds
                    setTimeout(() => {
                      setIsCallingRider(false);
                      setIsCallConnected(true);
                      showToast('Connected', 'Call connected with courier Leo V.', 'success');
                    }, 2000);
                  }
                }}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border cursor-pointer ${
                  isCallConnected
                    ? 'bg-red-500 hover:bg-red-600 text-white border-red-500'
                    : isCallingRider
                      ? 'bg-[#ab3500] text-white border-[#ab3500] animate-pulse'
                      : themeMode === 'warm' ? 'bg-[#f5ede4] hover:bg-[#e9ddcf] text-[#3d2b1f] border-[#d4c4b8]/50' :
                        themeMode === 'dark' ? 'bg-[#2e302f] hover:bg-[#383a39] text-[#f5f5f5] border-white/20' :
                        'bg-[#f3f3f3] hover:bg-[#e8e8e8] text-[#1a1c1c] border-[#e1bfb5]/50'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {isCallConnected ? 'call_end' : 'call'}
                </span>
                <span>
                  {isCallingRider ? 'Calling...' : isCallConnected ? formatCallDuration(callDuration) : 'Call Driver'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsChatOpen(!isChatOpen)}
                className="py-2.5 px-3 rounded-xl bg-[#ab3500] hover:bg-[#8f2c00] text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors shadow-md shadow-[#ab3500]/20 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">chat</span>
                <span>Direct Message</span>
              </button>
            </div>

            {/* Courier Chat Drawer Inline */}
            {isChatOpen && (
              <div className={`p-3.5 rounded-2xl border space-y-3 animate-in fade-in duration-150 ${
                themeMode === 'warm' ? 'bg-[#fffbf7] border-[#d4c4b8]/50' :
                themeMode === 'dark' ? 'bg-[#242625] border-white/20' :
                'bg-[#f9f9f9] border-[#e1bfb5]/50'
              }`}>
                <div className={`flex items-center justify-between pb-1 border-b ${
                  themeMode === 'warm' ? 'border-b-[#d4c4b8]/30' :
                  themeMode === 'dark' ? 'border-b-white/20' :
                  'border-b-[#e1bfb5]/30'
                }`}>
                  <span className={`text-[11px] font-bold ${
                    themeMode === 'warm' ? 'text-[#3d2b1f]' :
                    themeMode === 'dark' ? 'text-[#f5f5f5]' :
                    'text-[#1a1c1c]'
                  }`}>Direct Chat with Leo V.</span>
                  <button onClick={() => setIsChatOpen(false)} className={`text-[11px] hover:underline ${
                    themeMode === 'warm' ? 'text-[#6b5a4a]' :
                    themeMode === 'dark' ? 'text-[#c4c4c4]' :
                    'text-[#8d7168]'
                  }`}>
                    Close
                  </button>
                </div>

                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {chatHistory.map((msg, i) => (
                    <div
                      key={i}
                      className={`p-2.5 rounded-xl text-xs max-w-[85%] ${
                        msg.sender === 'customer'
                          ? 'ml-auto bg-[#ab3500] text-white rounded-br-none'
                          : themeMode === 'warm' ? 'bg-[#fffbf7] text-[#3d2b1f] border border-[#d4c4b8]/40 rounded-bl-none' :
                          themeMode === 'dark' ? 'bg-[#242625] text-[#f5f5f5] border border-white/20 rounded-bl-none' :
                          'bg-white text-[#1a1c1c] border border-[#e1bfb5]/40 rounded-bl-none'
                      }`}
                    >
                      <p>{msg.text}</p>
                      <span className="text-[9px] opacity-70 block text-right mt-0.5">{msg.time}</span>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSendRiderChat} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Message courier..."
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    className="flex-1 glass-input px-3 py-1.5 rounded-xl text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-[#ab3500] text-white text-xs font-bold"
                  >
                    Send
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Itemized Order Receipt */}
          <div className={`glass-panel rounded-3xl p-5 border space-y-4 ${
            themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
            themeMode === 'dark' ? 'border-white/20' :
            'border-[#e1bfb5]/50'
          }`}>
            <h4 className={`font-heading font-bold text-xs uppercase tracking-wider pb-2 border-b ${
              themeMode === 'warm' ? 'text-[#3d2b1f] border-b-[#d4c4b8]/40' :
              themeMode === 'dark' ? 'text-[#f5f5f5] border-b-white/20' :
              'text-[#1a1c1c] border-b-[#e1bfb5]/40'
            }`}>
              Receipt & Item Breakdown
            </h4>

            <div className="space-y-2.5 text-xs">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex justify-between items-start">
                  <div>
                    <span className={`font-bold ${
                      themeMode === 'warm' ? 'text-[#3d2b1f]' :
                      themeMode === 'dark' ? 'text-[#f5f5f5]' :
                      'text-[#1a1c1c]'
                    }`}>{item.quantity}x {item.name}</span>
                    {item.specialInstructions && (
                      <p className="text-[10px] text-[#006c4f] italic">{item.specialInstructions}</p>
                    )}
                  </div>
                  <span className={`font-bold ${
                    themeMode === 'warm' ? 'text-[#3d2b1f]' :
                    themeMode === 'dark' ? 'text-[#f5f5f5]' :
                    'text-[#1a1c1c]'
                  }`}>${(item.price * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className={`pt-3 border-t space-y-1.5 text-xs ${
              themeMode === 'warm' ? 'border-t-[#d4c4b8]/40' :
              themeMode === 'dark' ? 'border-t-white/20' :
              'border-t-[#e1bfb5]/40'
            }`}>
              <div className={`flex justify-between ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#594139]'
              }`}>
                <span>Subtotal</span>
                <span>${order.subtotal.toFixed(2)}</span>
              </div>
              <div className={`flex justify-between ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#594139]'
              }`}>
                <span>Delivery & Courier Fee</span>
                <span>${order.deliveryFee.toFixed(2)}</span>
              </div>
              <div className={`flex justify-between ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#594139]'
              }`}>
                <span>Driver Tip</span>
                <span>${order.tip.toFixed(2)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-[#006c4f] font-bold">
                  <span>Discount Applied</span>
                  <span>-${order.discount.toFixed(2)}</span>
                </div>
              )}
              <div className={`pt-2 border-t flex justify-between font-heading font-extrabold text-sm ${
                themeMode === 'warm' ? 'border-t-[#d4c4b8]/40 text-[#3d2b1f]' :
                themeMode === 'dark' ? 'border-t-white/20 text-[#f5f5f5]' :
                'border-t-[#e1bfb5]/40 text-[#1a1c1c]'
              }`}>
                <span>
                  {order.paymentMethod.replace('_', ' ').toUpperCase()} ({(order.paymentStatus ?? 'pending').toUpperCase()})
                </span>
                <span className="text-[#ab3500]">
                  {order.currency === 'MWK' ? `MWK ${order.total.toLocaleString()}` : `$${order.total.toFixed(2)}`}
                </span>
              </div>
            </div>

            {(order.paymentUrl ||
              (order.paymentMethod === 'paychangu' &&
                order.paymentTransactionId &&
                order.paymentStatus === 'pending') ||
              ['incoming', 'accepted'].includes(order.status)) && (
              <div className="flex flex-wrap gap-2 pt-2">
                {order.paymentUrl && order.paymentStatus === 'pending' && (
                  <a
                    href={order.paymentUrl}
                    className="flex-1 text-center py-2 px-3 rounded-xl bg-[#006c4f] hover:bg-[#00553e] text-white text-xs font-bold transition-colors"
                  >
                    Pay via Paychangu
                  </a>
                )}
                {order.paymentMethod === 'paychangu' &&
                  order.paymentTransactionId &&
                  order.paymentStatus === 'pending' && (
                    <button
                      type="button"
                      onClick={() => void verifyOrderPayment(order.id, order.paymentTransactionId!)}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#24619d] hover:bg-[#1b4a78] text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      Verify Payment
                    </button>
                  )}
                {['incoming', 'accepted'].includes(order.status) && (
                  <button
                    type="button"
                    onClick={() => void cancelOrder(order.id)}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#ba1a1a]/15 hover:bg-[#ba1a1a]/25 text-[#ba1a1a] text-xs font-bold transition-colors cursor-pointer"
                  >
                    Cancel Order
                  </button>
                )}
              </div>
            )}

            <div className="pt-2 text-center">
              <button
                onClick={() => setCustomerTab('support')}
                className={`text-xs font-semibold underline ${
                  themeMode === 'warm' ? 'text-[#6b5a4a] hover:text-[#ab3500]' :
                  themeMode === 'dark' ? 'text-[#c4c4c4] hover:text-[#ab3500]' :
                  'text-[#8d7168] hover:text-[#ab3500]'
                }`}
              >
                Having an issue with this order? Report to Help Desk
              </button>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
