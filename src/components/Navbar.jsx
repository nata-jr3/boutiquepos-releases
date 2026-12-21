import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import { ShoppingBag, Store, Home, Eye, Lock, Shield, User } from 'lucide-react';
import { formatETB } from '../utils/constants';
import { playTapSound } from '../utils/sound';
import TenantSwitchModal from './TenantSwitchModal';
import OwnerPinOverrideModal from './OwnerPinOverrideModal';
import ModalErrorBoundary from './ModalErrorBoundary';

export default function Navbar() {
  const {
    cartItemCount,
    cartTotalRevenue,
    setIsCartOpen,
    setActiveTab,
    setRentSettingsModalOpen,
    settingsModalOpen,
    setSettingsModalOpen
  } = useStore();

  const {
    currentTenant,
    trialDaysRemaining,
    subscriptionDaysRemaining,
    setPaymentModalOpen,
    lockCounter,
    isPartnerView,
    currentRole,
    isOwnerMode,
    isCashierMode,
    switchToOwnerMode,
    switchToCashierMode
  } = useTenant();

  const [ownerOverrideOpen, setOwnerOverrideOpen] = useState(false);

  useEffect(() => {
    const onEsc = () => setOwnerOverrideOpen(false);
    const onOpenSettings = () => {
      if (isCashierMode) {
        setOwnerOverrideOpen(true);
      } else {
        setSettingsModalOpen(true);
      }
    };
    window.addEventListener('boutiquepos-esc', onEsc);
    window.addEventListener('boutiquepos-open-settings', onOpenSettings);
    return () => {
      window.removeEventListener('boutiquepos-esc', onEsc);
      window.removeEventListener('boutiquepos-open-settings', onOpenSettings);
    };
  }, [isCashierMode, setSettingsModalOpen]);

  const isPaid = currentTenant?.status === 'active_paid';
  const isTrial = currentTenant?.status === 'trial';
  const isPending = currentTenant?.status === 'pending_verification';
  const isExpired = currentTenant?.status === 'expired_locked';

  const [cartBounce, setCartBounce] = useState(false);
  const prevCountRef = useRef(cartItemCount);

  useEffect(() => {
    if (cartItemCount > prevCountRef.current) {
      setCartBounce(true);
      const timer = setTimeout(() => setCartBounce(false), 650);
      return () => clearTimeout(timer);
    }
    prevCountRef.current = cartItemCount;
  }, [cartItemCount]);

  return (
    <>
      <header className="sticky top-0 z-30 safe-top bg-white/95 backdrop-blur-md border-b border-stone-200 shadow-xs px-2.5 sm:px-4 lg:px-6 py-2">
        <div className="flex items-center justify-between gap-1 sm:gap-2 max-w-md lg:max-w-none mx-auto">
          {/* Boutique Shop Profile Trigger */}
          <button
            type="button"
            onClick={() => {
              playTapSound();
              if (isCashierMode) {
                setOwnerOverrideOpen(true);
              } else {
                setSettingsModalOpen(true);
              }
            }}
            className="flex items-center space-x-1.5 sm:space-x-2 text-left active-press transition flex-1 min-w-0 pr-0.5"
            title={isCashierMode ? "Cashier Mode - Tap to enter Master Owner PIN" : "View Shop Account & Subscription"}
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-boutique-500 to-boutique-700 text-white flex items-center justify-center shadow-md shrink-0">
              <Store className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="font-black text-stone-900 tracking-tight text-xs truncate leading-tight block">
                {currentTenant?.shopName || 'BoutiquePOS'}
              </span>
              <span className="text-[10px] text-stone-500 truncate block font-medium">
                {isPartnerView
                  ? '👁️ Read-Only Partner'
                  : isCashierMode
                  ? `👤 Cashier: ${currentTenant?.cashierName || 'Staff'}`
                  : (currentTenant?.ownerName || 'Retail Portal')}
              </span>
            </div>
          </button>

          {/* Right Header Actions */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {isPartnerView ? (
              /* Partner View Status Badge */
              <div className="flex items-center space-x-1.5 bg-sky-950 text-white px-2.5 py-1.5 rounded-xl text-[10px] font-black border border-sky-800 shadow-2xs">
                <Eye className="w-3.5 h-3.5 text-sky-400" />
                <span>Partner Read-Only</span>
              </div>
            ) : (
              <>
                {/* Subtle Subscription Status Pill (Opens Upgrade Modal) */}
                <button
                  onClick={() => {
                    playTapSound();
                    setPaymentModalOpen(true);
                  }}
                  className={`px-2 py-1 rounded-xl text-[10px] font-extrabold border transition flex items-center space-x-1 active-press ${
                    isPaid
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                      : isTrial
                      ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                      : isPending
                      ? 'bg-purple-50 text-purple-900 border-purple-300 animate-pulse'
                      : 'bg-red-50 text-red-900 border-red-300'
                  }`}
                  title="Subscription Status - Tap to Manage Plan"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isPaid ? 'bg-emerald-500' : isTrial ? 'bg-amber-500' : isPending ? 'bg-purple-500' : 'bg-red-500'
                    }`}
                  />
                  <span className="truncate max-w-[85px]">
                    {isPaid
                      ? `Active: ${subscriptionDaysRemaining}d`
                      : isTrial
                      ? `Trial: ${trialDaysRemaining}d`
                      : isPending
                      ? 'Reviewing'
                      : 'Expired'}
                  </span>
                </button>

                {/* Role-Based Mode Pill (Owner vs Cashier) */}
                {isCashierMode ? (
                  <button
                    onClick={() => {
                      playTapSound();
                      setOwnerOverrideOpen(true);
                    }}
                    className="px-2 py-1 rounded-xl text-[10px] font-black bg-amber-500/15 text-amber-900 border border-amber-300 hover:bg-amber-500/25 transition active-press flex items-center space-x-1"
                    title="Cashier Mode active. Tap to unlock Master Owner Mode."
                  >
                    <User className="w-3 h-3 text-amber-700" />
                    <span>ካሼር (Staff)</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      playTapSound();
                      switchToCashierMode();
                    }}
                    className="hidden sm:flex px-2 py-1 rounded-xl text-[10px] font-bold bg-stone-100 text-stone-700 border border-stone-200 hover:bg-stone-200 transition active-press items-center space-x-1"
                    title="Owner Mode active. Tap to switch to Staff Cashier Mode."
                  >
                    <Shield className="w-3 h-3 text-emerald-600" />
                    <span>ባለቤት</span>
                  </button>
                )}

                {/* Shop Rent Settings Icon */}
                <button
                  onClick={() => {
                    playTapSound();
                    setRentSettingsModalOpen(true);
                  }}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 flex items-center justify-center transition active-press border border-stone-200"
                  title="Monthly Shop Rent Settings"
                  aria-label="Rent settings"
                >
                  <Home className="w-3.5 h-3.5 text-stone-700" />
                </button>

                {/* 4-Digit Passcode Quick-Lock Button */}
                <button
                  onClick={() => {
                    playTapSound();
                    lockCounter();
                  }}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 flex items-center justify-center transition active-press border border-stone-200"
                  title="Quick-Lock Counter (የይለፍ ቃል ቆልፍ)"
                  aria-label="Lock counter"
                >
                  <Lock className="w-3.5 h-3.5 text-stone-700" />
                </button>

                {/* Subtle Non-Clickable Cloud Synced Status */}
                <div
                  className="hidden sm:flex items-center space-x-1 px-2 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-[10px] font-bold text-stone-600 select-none"
                  title="Silent background cloud synchronization active"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Synced</span>
                </div>

                {/* Cart Trigger (opens drawer on mobile; focuses Sell Counter on desktop) */}
                <button
                  onClick={() => {
                    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
                      setActiveTab('sell');
                    } else {
                      setIsCartOpen(true);
                    }
                  }}
                  className={`relative flex items-center space-x-1 sm:space-x-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl transition-all active-press min-h-[34px] sm:min-h-[36px] ${
                    cartBounce ? 'scale-110 shadow-lg ring-2 ring-amber-400' : ''
                  } ${
                    cartItemCount > 0
                      ? 'bg-boutique-600 text-white shadow-md shadow-boutique-500/25'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200 border border-stone-200'
                  }`}
                  aria-label="Open Shopping Cart"
                >
                  <div className="relative">
                    <ShoppingBag className={`w-4 h-4 ${cartBounce ? 'animate-bounce' : ''}`} />
                    {cartItemCount > 0 && (
                      <span className={`absolute -top-1.5 -right-2 bg-amber-400 text-stone-900 text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center shadow-xs ${cartBounce ? 'scale-125' : ''}`}>
                        {cartItemCount}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold whitespace-nowrap">
                    {cartItemCount > 0 ? formatETB(cartTotalRevenue) : 'Cart'}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <ModalErrorBoundary
        title="Shop Profile & Settings"
        onClose={() => setSettingsModalOpen(false)}
      >
        <TenantSwitchModal
          isOpen={settingsModalOpen}
          onClose={() => setSettingsModalOpen(false)}
        />
      </ModalErrorBoundary>

      <OwnerPinOverrideModal
        isOpen={ownerOverrideOpen}
        onClose={() => setOwnerOverrideOpen(false)}
        onSuccess={(enteredPin) => switchToOwnerMode(enteredPin)}
        title="የባለቤት ሞድ ቀይር (Switch to Owner Mode)"
        subtitle="ወደ ባለቤት ሙሉ ቁጥጥር ለመቀየር የባለቤቱን 4-አሃዝ ፒን ያስገቡ"
        actionLabel="Switch to Owner"
      />
    </>
  );
}
