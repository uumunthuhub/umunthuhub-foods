'use client';

import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { customerApi } from '../../lib/api';
import { MapPin, Plus, Star, Trash2 } from 'lucide-react';

interface Address {
  id: string;
  label: string;
  address: string;
  isDefault: boolean;
}

export const AddressesView: React.FC = () => {
  const {
    showToast,
    themeMode
  } = useApp();

  const [addresses, setAddresses] = useState<Address[]>([]);

  useEffect(() => {
    const hasToken =
      typeof window !== 'undefined' &&
      Boolean(window.localStorage.getItem('umunthuhub_access_token'));
    if (!hasToken) return;

    let cancelled = false;
    customerApi
      .listAddresses()
      .then((apiAddresses) => {
        if (cancelled) return;
        setAddresses(
          apiAddresses.map((addr) => ({
            id: addr.id,
            label: addr.label || 'Saved Address',
            address: [addr.addressLine1, addr.city, addr.country].filter(Boolean).join(', '),
            isDefault: Boolean(addr.isDefault),
          })),
        );
      })
      .catch(() => {
        // Keep empty list if unauthenticated or offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const [isAddingAddress, setIsAddingAddress] = useState(false);
  const [newAddressLabel, setNewAddressLabel] = useState('');
  const [newAddress, setNewAddress] = useState('');

  const handleSetDefault = (id: string) => {
    setAddresses(prev => prev.map(addr => ({
      ...addr,
      isDefault: addr.id === id
    })));
    showToast('Default Address Updated', 'Your delivery location has been updated', 'success');
  };

  const handleDeleteAddress = (id: string) => {
    const addressToDelete = addresses.find(a => a.id === id);
    if (addressToDelete?.isDefault) {
      showToast('Cannot Delete Default', 'Please set another address as default first', 'warning');
      return;
    }
    setAddresses(prev => prev.filter(addr => addr.id !== id));
    showToast('Address Removed', 'Delivery location has been deleted', 'info');
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddressLabel.trim() || !newAddress.trim()) {
      showToast('Missing Information', 'Please fill in all fields', 'warning');
      return;
    }

    try {
      const created = await customerApi.createAddress({
        label: newAddressLabel.trim(),
        addressLine1: newAddress.trim(),
        city: 'Lilongwe',
        country: 'MW',
        isDefault: addresses.length === 0,
      });

      const newAddr: Address = {
        id: created.id,
        label: created.label || newAddressLabel.trim(),
        address: [created.addressLine1, created.city, created.country].filter(Boolean).join(', '),
        isDefault: Boolean(created.isDefault),
      };

      setAddresses(prev => [...prev, newAddr]);
      setNewAddressLabel('');
      setNewAddress('');
      setIsAddingAddress(false);
      showToast('Address Added', 'New delivery location saved successfully', 'success');
    } catch (err) {
      showToast('Save Failed', err instanceof Error ? err.message : 'Sign in to save addresses', 'error');
    }
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className={`font-heading font-extrabold text-2xl sm:text-3xl ${
            themeMode === 'warm' ? 'text-[#3d2b1f]' :
            themeMode === 'dark' ? 'text-[#f5f5f5]' :
            'text-[#1a1c1c]'
          }`}>
            Saved Addresses
          </h1>
          <p className={`text-xs mt-0.5 ${
            themeMode === 'warm' ? 'text-[#6b5a4a]' :
            themeMode === 'dark' ? 'text-[#c4c4c4]' :
            'text-[#594139]'
          }`}>
            Manage your delivery locations for quick checkout
          </p>
        </div>
        <button
          onClick={() => setIsAddingAddress(true)}
          className={`flex items-center px-8 py-2 rounded-xl border text-xs font-bold shadow-sm transition-colors cursor-pointer ${
            themeMode === 'warm' ? 'bg-[#fffbf7] hover:bg-[#f5ede4] border-[#d4c4b8]/60 text-[#6b5a4a]' :
            themeMode === 'dark' ? 'bg-[#242625] hover:bg-[#2e302f] border-white/20 text-[#c4c4c4]' :
            'bg-white hover:bg-[#f3f3f3] border-[#e1bfb5]/60 text-[#594139]'
          }`}
        >
          <Plus className="w-3.5 h-3.5 mr-2" />
          Add New
        </button>
      </div>

      {/* Add Address Form */}
      {isAddingAddress && (
        <div className={`glass-panel rounded-2xl p-5 border ${
          themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
          themeMode === 'dark' ? 'border-white/20' :
          'border-[#e1bfb5]/50'
        }`}>
          <h3 className={`font-heading font-bold text-sm mb-4 ${
            themeMode === 'warm' ? 'text-[#3d2b1f]' :
            themeMode === 'dark' ? 'text-[#f5f5f5]' :
            'text-[#1a1c1c]'
          }`}>Add New Address</h3>
          <form onSubmit={handleAddAddress} className="space-y-3">
            <div>
              <label className={`block text-[10px] font-bold mb-1 ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#8d7168]'
              }`}>Label (e.g., 🏠 Home)</label>
              <input
                type="text"
                value={newAddressLabel}
                onChange={(e) => setNewAddressLabel(e.target.value)}
                placeholder="Enter label"
                className="w-full glass-input px-3 py-2 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className={`block text-[10px] font-bold mb-1 ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#8d7168]'
              }`}>Full Address</label>
              <input
                type="text"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Enter street address"
                className="w-full glass-input px-3 py-2 rounded-xl text-xs"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsAddingAddress(false);
                  setNewAddressLabel('');
                  setNewAddress('');
                }}
                className={`flex-1 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  themeMode === 'warm' ? 'bg-[#f3f3f3] text-[#594139] hover:bg-[#e8e8e8]' :
                  themeMode === 'dark' ? 'bg-[#2e302f] text-[#c4c4c4] hover:bg-[#383a39]' :
                  'bg-[#f3f3f3] text-[#594139] hover:bg-[#e8e8e8]'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 px-4 py-2 rounded-xl glass-button-primary text-xs font-bold"
              >
                Save Address
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Addresses List */}
      <div className="space-y-2">
        {addresses.map((address) => (
          <div
            key={address.id}
            className={`glass-panel rounded-2xl p-3 border transition-all ${
              address.isDefault ? 'ring-2 ring-[#ab3500]/30' : ''
            } ${
              themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
              themeMode === 'dark' ? 'border-white/20' :
              'border-[#e1bfb5]/50'
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-sm font-bold ${
                    themeMode === 'warm' ? 'text-[#3d2b1f]' :
                    themeMode === 'dark' ? 'text-[#f5f5f5]' :
                    'text-[#1a1c1c]'
                  }`}>
                    {address.label}
                  </span>
                  {address.isDefault && (
                    <span className="px-2 py-0.5 rounded-full bg-[#00ae81]/15 text-[#00ae81] text-[9px] font-bold uppercase">
                      Default
                    </span>
                  )}
                </div>
                <p className={`text-[11px] ${
                  themeMode === 'warm' ? 'text-[#6b5a4a]' :
                  themeMode === 'dark' ? 'text-[#c4c4c4]' :
                  'text-[#8d7168]'
                }`}>
                  {address.address}
                </p>
              </div>
              <div className="flex items-center gap-1 ml-3">
                {!address.isDefault && (
                  <button
                    onClick={() => handleSetDefault(address.id)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                      themeMode === 'warm' ? 'hover:bg-[#f5ede4] text-[#6b5a4a]' :
                      themeMode === 'dark' ? 'hover:bg-[#2e302f] text-[#c4c4c4]' :
                      'hover:bg-[#f3f3f3] text-[#8d7168]'
                    }`}
                    title="Set as default"
                  >
                    <Star className="w-4.5 h-4.5" />
                  </button>
                )}
                <button
                  onClick={() => handleDeleteAddress(address.id)}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    themeMode === 'warm' ? 'hover:bg-[#ffdad6]/40 text-[#ba1a1a]' :
                    themeMode === 'dark' ? 'hover:bg-[#ba1a1a]/20 text-[#ba1a1a]' :
                    'hover:bg-[#ffdad6]/40 text-[#ba1a1a]'
                  }`}
                  title="Delete address"
                >
                  <Trash2 className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
