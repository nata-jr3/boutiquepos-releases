import React from 'react';
import { useTenant, hasTenantUsedWelcomeDiscount } from '../context/TenantContext';
import {
  Lock,
  Sparkles,
  ShieldAlert,
  ArrowRight,
  LogOut,
  Phone,
  CheckCircle2,
  AlertTriangle,
  Store,
  WifiOff,
  Clock,
  RefreshCw,
  Wifi
} from 'lucide-react';
import { playTapSound } from '../utils/sound';
import PrivateCustomizationCTA from './PrivateCustomizationCTA';

export default function PaywallModal() {
  const {
    currentTenant,
    isPaywallLocked,
    isOnline,
    isClockTampered,
    isTrialOffline,
    clearTamperOnline,
    setPaymentModalOpen,
    paymentSubmissions,
    logoutTenant
  } = useTenant();

  // If not locked, or if payment is currently under verification, do not show hard paywall
  if (!isPaywallLocked || !currentTenant) return null;
  if (currentTenant.status === 'pending_verification') return null;

  // SCENARIO 1: CLOCK-TAMPERING SAFEGUARD
  if (isClockTampered) {
    return (
      <div className="fixed inset-0 z-50 bg-stone-950/90 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
        <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col border-2 border-red-500">
          {/* Header */}
          <div className="bg-gradient-to-br from-red-900 via-stone-900 to-red-950 text-white p-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-red-500/20 text-red-400 flex items-center justify-center mx-auto mb-3 shadow-inner border border-red-400/30">
              <Clock className="w-8 h-8 text-red-400 animate-pulse" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-red-500/30 text-red-200 border border-red-500/40">
              Anti-Tamper Security Alert
            </span>
            <h2 className="text-lg sm:text-xl font-black tracking-tight mt-2 text-white">
              የስልክዎ ሰዓት ትክክል አይደለም
            </h2>
            <p className="text-xs text-red-200/90 font-medium mt-1">
              ⚠️ የስልክዎ ሰዓት ትክክል አይደለም። እባክዎ ሰዓትዎን አስተካክለው በድጋሚ ይሞክሩ።
            </p>
          </div>

          {/* Body */}
          <div className="p-5 space-y-4 text-stone-800">
            <div className="p-4 bg-red-50 rounded-2xl border border-red-200 text-xs text-red-950 space-y-2">
              <p className="font-bold">
                ⚠️ የስልክዎ ሰዓት ትክክል አይደለም። እባክዎ ሰዓትዎን አስተካክለው በድጋሚ ይሞክሩ።
              </p>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                System clock mismatch detected. Please set your phone clock to automatic and reconnect.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              {isOnline ? (
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    clearTamperOnline();
                  }}
                  className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md shadow-emerald-600/30 flex items-center justify-center space-x-2 active-press transition min-h-[48px]"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Verify Time Online & Unlock Counter</span>
                </button>
              ) : (
                <div className="p-3.5 bg-stone-100 rounded-2xl border border-stone-200 text-center space-y-2">
                  <div className="flex items-center justify-center space-x-2 text-stone-700 font-bold text-xs">
                    <WifiOff className="w-4 h-4 text-stone-500" />
                    <span>Currently Offline</span>
                  </div>
                  <p className="text-[11px] text-stone-500">
                    Turn on Wi-Fi or Mobile Data on your device. The counter will automatically verify your license time.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  logoutTenant();
                }}
                className="w-full py-2.5 px-3 rounded-xl border border-stone-300 text-stone-600 hover:text-stone-900 font-bold text-xs flex items-center justify-center space-x-1.5 active-press transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Switch Shop / Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SCENARIO 2: TRIAL ACCOUNT ATTEMPTING OFFLINE USE
  if (isTrialOffline) {
    return (
      <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
        <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col border border-stone-200">
          {/* Header */}
          <div className="bg-gradient-to-br from-amber-600 via-stone-900 to-boutique-950 text-white p-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center mx-auto mb-3 shadow-inner backdrop-blur-xs">
              <WifiOff className="w-7 h-7 text-amber-300" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
              Online Required in Trial Mode
            </span>
            <h2 className="text-xl font-black tracking-tight mt-2 text-white">
              Internet Connection Required
            </h2>
            <p className="text-xs text-stone-300 font-medium mt-1">
              {currentTenant.shopName} (Trial Account)
            </p>
          </div>

          {/* Body */}
          <div className="p-5 space-y-4 text-stone-800">
            <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-950 space-y-2">
              <p className="font-bold">
                Why does 7-day free trial require internet?
              </p>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                Trial accounts must remain online to accurately track trial days against server time and sync stock. 
                <strong> Active paid subscribers (800 ETB/mo) unlock 100% offline access</strong> with encrypted local license storage.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <div className="p-3 bg-stone-100 rounded-xl text-center text-xs font-semibold text-stone-600 flex items-center justify-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                <span>Turn on Wi-Fi or Mobile Data to continue trial</span>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setPaymentModalOpen(true);
                }}
                className="w-full py-3.5 px-4 rounded-2xl bg-boutique-600 hover:bg-boutique-700 text-white font-extrabold text-xs shadow-md shadow-boutique-600/30 flex items-center justify-center space-x-2 active-press transition min-h-[48px]"
              >
                <span>Upgrade to Paid (Flexible Plans & Full Offline Mode)</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  logoutTenant();
                }}
                className="w-full py-2.5 px-3 rounded-xl border border-stone-300 text-stone-600 hover:text-stone-900 font-bold text-xs flex items-center justify-center space-x-1.5 active-press transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Switch Shop / Sign Out</span>
              </button>

              <PrivateCustomizationCTA className="mt-2" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SCENARIO 3: HARD LOCKOUT WHILE OFFLINE (Subscription Expired)
  if (!isOnline) {
    return (
      <div className="fixed inset-0 z-50 bg-stone-950/90 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
        <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col border border-stone-300">
          {/* Header */}
          <div className="bg-gradient-to-br from-stone-900 via-red-950 to-stone-900 text-white p-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-500/20 text-red-400 flex items-center justify-center mx-auto mb-3 shadow-inner border border-red-500/30">
              <WifiOff className="w-7 h-7 text-red-400" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
              Offline Renewal Required
            </span>
            <h2 className="text-xl font-black tracking-tight mt-2 text-white">
              Subscription Expired
            </h2>
            <p className="text-xs text-stone-300 font-medium mt-1">
              {currentTenant.shopName} ({currentTenant.phone})
            </p>
          </div>

          {/* Body */}
          <div className="p-5 space-y-4 text-stone-800">
            <div className="p-4 bg-red-50 rounded-2xl border border-red-200 text-xs text-red-950 space-y-2 text-center">
              <p className="font-extrabold text-sm text-red-900">
                Please turn on Wi-Fi or Mobile Data to renew your boutique subscription.
              </p>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                As soon as an internet connection is detected, the Telebirr payment submission form will open automatically.
              </p>
            </div>

            <div className="p-3.5 bg-stone-100 rounded-2xl border border-stone-200 text-center space-y-1.5">
              <div className="flex items-center justify-center space-x-2 text-stone-600 font-bold text-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
                <span>Waiting for internet connection...</span>
              </div>
              <p className="text-[10px] text-stone-500">
                Connect via Wi-Fi or cellular data to submit your Telebirr verification
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  logoutTenant();
                }}
                className="w-full py-2.5 px-3 rounded-xl border border-stone-300 text-stone-600 hover:text-stone-900 font-bold text-xs flex items-center justify-center space-x-1.5 active-press transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Switch Shop / Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SCENARIO 4: STANDARD ONLINE PAYWALL (Trial Expired or Subscription Ended)
  return (
    <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col border border-stone-200">
        {/* Paywall Header */}
        <div className="bg-gradient-to-br from-stone-900 via-boutique-950 to-stone-900 text-white p-6 text-center relative">
          <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center mx-auto mb-3 shadow-inner backdrop-blur-xs">
            <Lock className="w-7 h-7 text-amber-400" />
          </div>
          <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
            Subscription Required
          </span>
          <h2 className="text-xl font-black tracking-tight mt-2">
            Your Access Has Ended
          </h2>
          <p className="text-xs text-stone-300 font-medium mt-1">
            {currentTenant.shopName} ({currentTenant.phone})
          </p>
        </div>

        {/* Paywall Body */}
        <div className="p-5 space-y-4 text-stone-800">
          {currentTenant.pendingPayment?.status === 'rejected' && (
            <div className="p-3.5 bg-red-50 border-2 border-red-300 rounded-2xl text-left text-xs space-y-1.5 animate-in fade-in">
              <div className="flex items-center space-x-1.5 text-red-700 font-extrabold">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span>Payment Rejected (Incorrect Transaction ID or Wrong Amount)</span>
              </div>
              <p className="text-[11px] text-red-700 font-bold bg-white/60 p-2 rounded-lg border border-red-200">
                "{currentTenant.pendingPayment?.rejectionReason || 'Please submit a valid Telebirr screen or payment.'}"
              </p>
            </div>
          )}

          <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 text-xs space-y-2">
            <p className="font-bold text-stone-900">
              Subscribe to continue using your Children's Boutique POS portal:
            </p>
            <ul className="space-y-1.5 text-stone-600 text-[11px]">
              <li className="flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span><strong>100% Offline Mode:</strong> Sell & manage stock without Wi-Fi</span>
              </li>
              <li className="flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Unlimited mobile camera capture & stock catalog</span>
              </li>
              <li className="flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Customer credit / Idda book & daily profit tracking</span>
              </li>
              <li className="flex items-center space-x-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Automatic silent background cloud sync when online</span>
              </li>
            </ul>
          </div>

          {/* Pricing Highlight with 50% First Month Welcome Deal (strictly hidden after first use) */}
          {(() => {
            const hasUsedDiscount = hasTenantUsedWelcomeDiscount(currentTenant, paymentSubmissions);
            return (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-boutique-50 to-amber-50 border border-boutique-200 flex items-center justify-between">
                <div>
                  <div className="flex items-center space-x-1.5">
                    <p className="text-[10px] font-bold text-boutique-800 uppercase tracking-wider">
                      Flexible Boutique Plans
                    </p>
                    {!hasUsedDiscount && (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-400 text-stone-950">
                        50% OFF FIRST MONTH
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline space-x-1.5 mt-0.5">
                    <span className="text-2xl font-black text-stone-900">
                      {hasUsedDiscount ? '800' : '400'}
                    </span>
                    {!hasUsedDiscount && (
                      <span className="text-xs text-stone-400 line-through font-mono">
                        800
                      </span>
                    )}
                    <span className="text-xs font-bold text-stone-500">
                      ETB {!hasUsedDiscount ? '(1st Mo Welcome Deal)' : '/ Month'} &bull; 1 to 24 Months
                    </span>
                  </div>
                  <p className="text-[10px] text-emerald-700 font-bold mt-0.5">
                    {!hasUsedDiscount
                      ? 'Renews at standard 800 Birr/month &bull; Save up to 3,200 Birr on bundles'
                      : 'Save up to 3,200 Birr on multi-month packages'}
                  </p>
                </div>
                <div className="px-3 py-1 rounded-xl bg-boutique-600 text-white text-[11px] font-extrabold shadow-xs shrink-0">
                  Telebirr Pay
                </div>
              </div>
            );
          })()}

          {/* Action Buttons */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setPaymentModalOpen(true);
              }}
              className="w-full py-3.5 px-4 rounded-2xl bg-boutique-600 hover:bg-boutique-700 text-white font-extrabold text-xs shadow-md shadow-boutique-600/30 flex items-center justify-center space-x-2 active-press transition min-h-[48px]"
            >
              <span>Choose Subscription Plan & Upgrade</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound();
                logoutTenant();
              }}
              className="w-full py-2.5 px-3 rounded-xl border border-stone-300 text-stone-600 hover:text-stone-900 font-bold text-xs flex items-center justify-center space-x-1.5 active-press transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Switch Shop / Sign Out</span>
            </button>

            {/* Private Customization Promotion Banner */}
            <PrivateCustomizationCTA className="mt-3" />
          </div>
        </div>
      </div>
    </div>
  );
}
