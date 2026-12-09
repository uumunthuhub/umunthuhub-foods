'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useApp } from '../../context/AppContext';
import { Settings, Shield, Bell, Moon, Sun, Palette, CheckCircle, Trash2, LogOut, User, Mail, Phone, X } from 'lucide-react';

export const SettingsView: React.FC = () => {
  const {
    themeMode,
    setThemeMode,
    showToast,
    platformSettings,
    updatePlatformSettings
  } = useApp();

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileData, setProfileData] = useState({
    name: 'Grayson Comrade',
    email: 'grayson.comrade@umunthuhub.com',
    phone: '+1 (555) 123-4567'
  });

  const handleToggleNotifications = () => {
    updatePlatformSettings({
      kitchenChimeEnabled: !platformSettings.kitchenChimeEnabled
    });
  };

  const handleToggleTwoFactor = () => {
    updatePlatformSettings({
      enableTwoFactorAuth: !platformSettings.enableTwoFactorAuth
    });
    showToast(
      platformSettings.enableTwoFactorAuth ? '2FA Disabled' : '2FA Enabled',
      platformSettings.enableTwoFactorAuth 
        ? 'Two-factor authentication has been turned off' 
        : 'Two-factor authentication has been enabled for your account',
      'success'
    );
  };

  const handleThemeChange = (mode: 'light' | 'warm' | 'dark') => {
    setThemeMode(mode);
    showToast('Theme Updated', `Switched to ${mode} mode`, 'success');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setIsEditingProfile(false);
    showToast('Profile Updated', 'Yourprofile information has been saved', 'success');
  };

  const handleCancelEdit = () => {
    setIsEditingProfile(false);
    setProfileData({
      name: 'Grayson Comrade',
      email: 'grayson.comrade@umunthuhub.com',
      phone: '+1 (555) 123-4567'
    });
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Header */}
      <div>
        <h1 className={`font-heading font-extrabold text-2xl sm:text-3xl ${
          themeMode === 'warm' ? 'text-[#3d2b1f]' :
          themeMode === 'dark' ? 'text-[#f5f5f5]' :
          'text-[#1a1c1c]'
        }`}>
          Account Settings
        </h1>
        <p className={`text-xs mt-0.5 ${
          themeMode === 'warm' ? 'text-[#6b5a4a]' :
          themeMode === 'dark' ? 'text-[#c4c4c4]' :
          'text-[#594139]'
        }`}>
          Manage your preferences, security, and account details
        </p>
      </div>

      {/* Profile Section */}
      <div className={`glass-panel rounded-2xl p-5 border ${
        themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
        themeMode === 'dark' ? 'border-white/20' :
        'border-[#e1bfb5]/50'
      }`}>
        <h3 className={`font-heading font-bold text-sm mb-4 ${
          themeMode === 'warm' ? 'text-[#3d2b1f]' :
          themeMode === 'dark' ? 'text-[#f5f5f5]' :
          'text-[#1a1c1c]'
        }`}>Profile Information</h3>
        
        {isEditingProfile ? (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className={`flex items-center gap-2 text-[10px] font-bold mb-1 ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#8d7168]'
              }`}>
                <User className="w-3.5 h-3.5" />
                Full Name
              </label>
              <input
                type="text"
                value={profileData.name}
                onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                placeholder="Enter your full name"
              />
            </div>
            <div>
              <label className={`flex items-center gap-2 text-[10px] font-bold mb-1 ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#8d7168]'
              }`}>
                <Mail className="w-3.5 h-3.5" />
                EmailAddress
              </label>
              <input
                type="email"
                value={profileData.email}
                onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                placeholder="Enter your email"
              />
            </div>
            <div>
              <label className={`flex items-center gap-2 text-[10px] font-bold mb-1 ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#8d7168]'
              }`}>
                <Phone className="w-3.5 h-3.5" />
                Phone Number
              </label>
              <input
                type="tel"
                value={profileData.phone}
                onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                className="w-full glass-input px-3 py-2 rounded-xl text-xs"
                placeholder="Enter your phone number"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={handleCancelEdit}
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
                Save Changes
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex items-center gap-4 mb-4">
              <Image
                src="/umunthuai.png"
                alt="Profile"
                width={64}
                height={64}
                className="w-16 h-16 rounded-full object-cover ring-2 ring-[#ab3500]/30"
              />
              <div>
                <p className={`font-bold text-sm ${
                  themeMode === 'warm' ? 'text-[#3d2b1f]' :
                  themeMode === 'dark' ? 'text-[#f5f5f5]' :
                  'text-[#1a1c1c]'
                }`}>{profileData.name}</p>
                <p className={`text-[11px] ${
                  themeMode === 'warm' ? 'text-[#6b5a4a]' :
                  themeMode === 'dark' ? 'text-[#c4c4c4]' :
                  'text-[#8d7168]'
                }`}>{profileData.email}</p>
                <p className={`text-[10px] mt-1 ${
                  themeMode === 'warm' ? 'text-[#6b5a4a]' :
                  themeMode === 'dark' ? 'text-[#c4c4c4]' :
                  'text-[#8d7168]'
                }`}>{profileData.phone}</p>
              </div>
            </div>

            <button
              onClick={() => setIsEditingProfile(true)}
              className={`w-full px-4 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                themeMode === 'warm' ? 'bg-[#fffbf7] hover:bg-[#f5ede4] border-[#d4c4b8]/60 text-[#6b5a4a]' :
                themeMode === 'dark' ? 'bg-[#242625] hover:bg-[#2e302f] border-white/20 text-[#c4c4c4]' :
                'bg-white hover:bg-[#f3f3f3] border-[#e1bfb5]/60 text-[#594139]'
              }`}
            >
              Edit Profile
            </button>
          </>
        )}
      </div>

      {/* Theme Selection */}
      <div className={`glass-panel rounded-2xl p-5 border ${
        themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
        themeMode === 'dark' ? 'border-white/20' :
        'border-[#e1bfb5]/50'
      }`}>
        <h3 className={`font-heading font-bold text-sm mb-4 ${
          themeMode === 'warm' ? 'text-[#3d2b1f]' :
          themeMode === 'dark' ? 'text-[#f5f5f5]' :
          'text-[#1a1c1c]'
        }`}>Appearance</h3>
        
        <div className="grid grid-cols-3 gap-3">
          {[
            { mode: 'light' as const, label: 'Light', bg: 'bg-white', border: 'border-[#e1bfb5]', text: 'text-gray-700' },
            { mode: 'warm' as const, label: 'Warm', bg: 'bg-[#fffbf7]', border: 'border-[#d4c4b8]', text: 'text-[#3d2b1f]' },
            { mode: 'dark' as const, label: 'Dark', bg: 'bg-[#242625]', border: 'border-white/20', text: 'text-white' }
          ].map((theme) => (
            <button
              key={theme.mode}
              onClick={() => handleThemeChange(theme.mode)}
              className={`relative p-4 rounded-xl border-2 transition-all cursor-pointer ${
                themeMode === theme.mode 
                  ? 'border-[#ab3500] ring-2 ring-[#ab3500]/20' 
                  : theme.border
              } ${theme.bg}`}
            >
              <div className={`text-center`}>
                <div className={`w-8 h-8 rounded-full mx-auto mb-2 ${
                  theme.mode === 'light' ? 'bg-gray-100' :
                  theme.mode === 'warm' ? 'bg-[#f5ede4]' :
                  'bg-[#383a39]'
                }`} />
                <p className={`text-[10px] font-bold ${theme.text}`}>
                  {theme.label}
                </p>
                {themeMode === theme.mode && (
                  <span className="absolute top-2 right-2 text-[#ab3500]">
                    <CheckCircle className="w-4.5 h-4.5" />
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Security Settings */}
      <div className={`glass-panel rounded-2xl p-5 border ${
        themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
        themeMode === 'dark' ? 'border-white/20' :
        'border-[#e1bfb5]/50'
      }`}>
        <h3 className={`font-heading font-bold text-sm mb-4 ${
          themeMode === 'warm' ? 'text-[#3d2b1f]' :
          themeMode === 'dark' ? 'text-[#f5f5f5]' :
          'text-[#1a1c1c]'
        }`}>Security</h3>
        
        <div className="space-y-3">
          {/* Two-Factor Auth */}
          <div className="flex items-center justify-between py-2">
            <div>
              <p className={`text-xs font-bold ${
                themeMode === 'warm' ? 'text-[#3d2b1f]' :
                themeMode === 'dark' ? 'text-[#f5f5f5]' :
                'text-[#1a1c1c]'
              }`}>Two-Factor Authentication</p>
              <p className={`text-[10px] ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#8d7168]'
              }`}>Add extra security to your account</p>
            </div>
            <button
              onClick={handleToggleTwoFactor}
              className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer ${
                platformSettings.enableTwoFactorAuth ? 'bg-[#00ae81]' : 
                themeMode === 'warm' ? 'bg-[#d4c4b8]' :
                themeMode === 'dark' ? 'bg-[#3a3c3b]' :
                'bg-[#d4c4b8]'
              }`}
            >
              <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${
                platformSettings.enableTwoFactorAuth ? 'left-7' : 'left-1'
              }`} />
            </button>
          </div>

          {/* Change Password */}
          <button
            className={`w-full px-4 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              themeMode === 'warm' ? 'bg-[#fffbf7] hover:bg-[#f5ede4] border-[#d4c4b8]/60 text-[#6b5a4a]' :
              themeMode === 'dark' ? 'bg-[#242625] hover:bg-[#2e302f] border-white/20 text-[#c4c4c4]' :
              'bg-white hover:bg-[#f3f3f3] border-[#e1bfb5]/60 text-[#594139]'
            }`}
          >
            Change Password
          </button>
        </div>
      </div>

      {/* Notification Settings */}
      <div className={`glass-panel rounded-2xl p-5 border ${
        themeMode === 'warm' ? 'border-[#d4c4b8]/50' :
        themeMode === 'dark' ? 'border-white/20' :
        'border-[#e1bfb5]/50'
      }`}>
        <h3 className={`font-heading font-bold text-sm mb-4 ${
          themeMode === 'warm' ? 'text-[#3d2b1f]' :
          themeMode === 'dark' ? 'text-[#f5f5f5]' :
          'text-[#1a1c1c]'
        }`}>Notifications</h3>
        
        <div className="space-y-3">
          {/* Order Updates */}
          <div className="flex items-center justify-between py-2">
            <div>
              <p className={`text-xs font-bold ${
                themeMode === 'warm' ? 'text-[#3d2b1f]' :
                themeMode === 'dark' ? 'text-[#f5f5f5]' :
                'text-[#1a1c1c]'
              }`}>Order Updates</p>
              <p className={`text-[10px] ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#8d7168]'
              }`}>Get notified about your order status</p>
            </div>
            <button
              onClick={handleToggleNotifications}
              className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer ${
                platformSettings.kitchenChimeEnabled ? 'bg-[#00ae81]' :
                themeMode === 'warm' ? 'bg-[#d4c4b8]' :
                themeMode === 'dark' ? 'bg-[#3a3c3b]' :
                'bg-[#d4c4b8]'
              }`}
            >
              <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${
                platformSettings.kitchenChimeEnabled ? 'left-7' : 'left-1'
              }`} />
            </button>
          </div>

          {/* Promotions */}
          <div className="flex items-center justify-between py-2">
            <div>
              <p className={`text-xs font-bold ${
                themeMode === 'warm' ? 'text-[#3d2b1f]' :
                themeMode === 'dark' ? 'text-[#f5f5f5]' :
                'text-[#1a1c1c]'
              }`}>Promotions & Offers</p>
              <p className={`text-[10px] ${
                themeMode === 'warm' ? 'text-[#6b5a4a]' :
                themeMode === 'dark' ? 'text-[#c4c4c4]' :
                'text-[#8d7168]'
              }`}>Receive deals and loyalty rewards</p>
            </div>
            <button className={`relative w-12 h-6 rounded-full bg-[#00ae81] transition-colors cursor-pointer`}>
              <span className="absolute top-1 left-7 w-4 h-4 rounded-full bg-white shadow-sm" />
            </button>
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div className={`glass-panel rounded-2xl p-5 border border-[#ba1a1a]/30 ${
        themeMode === 'warm' ? 'bg-[#fff5f3]' :
        themeMode === 'dark' ? 'bg-[#ba1a1a]/10' :
        'bg-[#fff5f3]'
      }`}>
        <h3 className={`font-heading font-bold text-sm mb-4 text-[#ba1a1a]`}>Danger Zone</h3>
        
        <button
          className={`w-full px-4 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer border-[#ba1a1a]/50 text-[#ba1a1a] hover:bg-[#ba1a1a]/10`}
        >
          Delete Account
        </button>
      </div>
    </div>
  );
};
