import React, { useState } from 'react';
import { useTenant, getTenantActivePlan } from '../context/TenantContext';
import { useStore } from '../context/StoreContext';
import {
  X,
  Store,
  LogOut,
  CreditCard,
  CheckCircle2,
  Clock,
  Shield,
  Phone,
  User,
  ArrowRight,
  Eye,
  Copy,
  Calendar,
  Sparkles,
  Lock,
  Gift,
  ShieldAlert
} from 'lucide-react';
import { playTapSound, playSuccessChime } from '../utils/sound';
import PrivateCustomizationCTA from './PrivateCustomizationCTA';
import LegalModal from './LegalModal';
import ReferralInviteModal from './ReferralInviteModal';
import SecurityAuditModal from './SecurityAuditModal';

export default function TenantSwitchModal({ isOpen, onClose }) {
  const {
    currentTenant,
    logoutTenant,
    lockCounter,
    setPaymentModalOpen,
    trialDaysRemaining,
    subscriptionDaysRemaining,
    getPartnerViewLink,
    isPartnerView,
    updateCashierPin,
    updateCashierSettings,
    updateOwnerPin,
    updateStoreReceiptSettings,
    isOwnerMode
  } = useTenant();

  const { showToast } = useStore();
  const [copiedPartnerLink, setCopiedPartnerLink] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState('privacy');
  const [referralInviteOpen, setReferralInviteOpen] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [cashierPinInput, setCashierPinInput] = useState(() => currentTenant?.cashierPin || '5678');
  const [cashierNameInput, setCashierNameInput] = useState(() => currentTenant?.cashierName || 'Tigist');
  const [cashierPerms, setCashierPerms] = useState(() => currentTenant?.cashierPermissions || {
    canAddStock: false,
    canRecordDebt: false,
    canViewStock: false
  });
  const [ownerPinInput, setOwnerPinInput] = useState(() => currentTenant?.pin || '1234');
  const [storeLocationInput, setStoreLocationInput] = useState(() => currentTenant?.storeLocation || 'Addis Ababa, Ethiopia');
  const [enableVatTaxInput, setEnableVatTaxInput] = useState(() => Boolean(currentTenant?.enableVatTax));
  const [pinSavedFeedback, setPinSavedFeedback] = useState(false);

  if (!isOpen || !currentTenant) return null;

  const isPaid = currentTenant.status === 'active_paid';
  const isTrial = currentTenant.status === 'trial';
  const isPending = currentTenant.status === 'pending_verification';
  const isExpired = currentTenant.status === 'expired_locked';

  const activePlanName = getTenantActivePlan(currentTenant);

  const handleCopyPartnerLink = () => {
    playSuccessChime();
    const link = getPartnerViewLink(currentTenant.phone);
    navigator.clipboard.writeText(link);
    setCopiedPartnerLink(true);
    showToast('Secure Partner View (Read-Only) link copied to clipboard!', 'success');
    setTimeout(() => setCopiedPartnerLink(false), 2500);
  };

  const handleSavePins = () => {
    playSuccessChime();
    if (cashierPinInput.length === 4) {
      updateCashierSettings({
        cashierPin: cashierPinInput,
        cashierName: cashierNameInput.trim() || 'Tigist',
        cashierPermissions: cashierPerms
      });
    }
    if (ownerPinInput.length === 4) {
      updateOwnerPin(ownerPinInput);
    }
    updateStoreReceiptSettings({
      storeLocation: storeLocationInput.trim() || 'Addis Ababa, Ethiopia',
      enableVatTax: enableVatTaxInput
    });
    setPinSavedFeedback(true);
    showToast('Security PINs, Cashier Permissions & Receipt Settings updated!', 'success');
    setTimeout(() => setPinSavedFeedback(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 pt-[max(1rem,env(safe-area-inset-top))] sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[calc(100dvh-max(1.25rem,env(safe-area-inset-top)))] sm:max-h-[90vh] border border-stone-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-boutique-600 text-white flex items-center justify-center font-bold shadow-xs">
              <Store className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Shop Profile & Subscription
              </h2>
              <p className="text-xs text-stone-500">
                Single-Tenant Account Center
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-stone-200/70 text-stone-700 flex items-center justify-center hover:bg-stone-300 transition active-press"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Current Shop Profile Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-stone-900 to-stone-800 text-white shadow-soft space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest block">
                  Active Boutique
                </span>
                <h3 className="font-black text-base tracking-tight text-white mt-0.5">
                  {currentTenant.shopName}
                </h3>
              </div>

              <div className="text-right">
                {isPaid && (
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500 text-stone-950 border border-emerald-400">
                    🟢 {activePlanName || 'Active'} ({subscriptionDaysRemaining}d)
                  </span>
                )}
                {isTrial && (
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-400 text-stone-950 border border-amber-300">
                    ⏳ Trial ({trialDaysRemaining}d Left)
                  </span>
                )}
                {isPending && (
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-purple-500 text-white border border-purple-400 animate-pulse">
                    🟣 Under Review
                  </span>
                )}
                {isExpired && (
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-red-500 text-white border border-red-400">
                    🔒 Expired
                  </span>
                )}
              </div>
            </div>

            {/* Active Plan & Remaining Timeline Breakdown */}
            <div className="pt-2 border-t border-stone-700/80 grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-stone-400 block font-semibold">Active Plan:</span>
                <span className="font-black text-amber-300 text-xs">
                  {isPaid
                    ? (activePlanName || '1 Month Plan')
                    : isTrial
                    ? '7-Day Free Trial'
                    : isPending
                    ? (currentTenant.pendingPayment?.planName || 'Plan Under Review')
                    : 'Access Expired'}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-stone-400 block font-semibold">Remaining Timeline:</span>
                <span className="font-black text-emerald-400 text-xs font-mono">
                  {isPaid
                    ? `${subscriptionDaysRemaining} Days Left`
                    : isTrial
                    ? `${trialDaysRemaining} Days Left`
                    : '0 Days'}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-stone-700/80 space-y-1.5 text-xs text-stone-300">
              <div className="flex items-center space-x-2">
                <User className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                <span>Owner: <strong className="text-white">{currentTenant.ownerName}</strong></span>
              </div>
              <div className="flex items-center space-x-2">
                <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                <span>Registered Phone: <strong className="text-amber-300 font-mono">{currentTenant.phone}</strong></span>
              </div>
            </div>
          </div>

          {/* Partner View (Read-Only) Tokenized Link */}
          {!isPartnerView && (
            <div className="p-3.5 bg-sky-50 rounded-2xl border border-sky-200 space-y-2">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center font-bold shrink-0">
                  <Eye className="w-4 h-4 text-sky-700" />
                </div>
                <div>
                  <h4 className="font-extrabold text-xs text-sky-950">
                    Partner View (Read-Only)
                  </h4>
                  <p className="text-[11px] text-sky-800 leading-tight">
                    Share a read-only dashboard link for a business partner to monitor live sales & stock without counter cashier access.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyPartnerLink}
                className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs border transition flex items-center justify-center space-x-1.5 active-press ${
                  copiedPartnerLink
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white hover:bg-sky-100 text-sky-900 border-sky-300 shadow-2xs'
                }`}
              >
                {copiedPartnerLink ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPartnerLink ? 'Partner Link Copied!' : 'Copy Partner View Link'}</span>
              </button>
            </div>
          )}

          {/* Security PIN Management: Owner vs Staff Cashier PIN */}
          {!isPartnerView && isOwnerMode && (
            <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-lg bg-stone-200 text-stone-700 flex items-center justify-center font-bold">
                  <Lock className="w-4 h-4 text-stone-700" />
                </div>
                <div>
                  <h4 className="font-extrabold text-xs text-stone-900">
                    4-Digit Security PINs (የይለፍ ቃሎች)
                  </h4>
                  <p className="text-[11px] text-stone-500">
                    Separate Master Owner PIN from Staff Cashier PIN
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-stone-600 block">
                    👑 Master Owner PIN:
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    value={ownerPinInput}
                    onChange={(e) => setOwnerPinInput(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="1234"
                    className="w-full px-3 py-2 text-center text-sm font-black font-mono rounded-xl border border-stone-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
                  />
                  <span className="text-[10px] text-stone-400 block text-center">Full control</span>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase text-amber-800 block">
                    👤 Staff Cashier PIN:
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    value={cashierPinInput}
                    onChange={(e) => setCashierPinInput(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="5678"
                    className="w-full px-3 py-2 text-center text-sm font-black font-mono rounded-xl border border-amber-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                  />
                  <span className="text-[10px] text-amber-700 block text-center">Restricted counter</span>
                </div>
              </div>

              {/* Staff Cashier Real Name (for Audit Trail) */}
              <div className="space-y-1 pt-1 border-t border-stone-200">
                <label className="text-[10px] font-black uppercase text-stone-700 block">
                  👤 Staff Cashier Name (የካሸር ስም):
                </label>
                <input
                  type="text"
                  value={cashierNameInput}
                  onChange={(e) => setCashierNameInput(e.target.value)}
                  placeholder="e.g. Tigist, Sara, Cashier 1"
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-stone-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
                />
                <span className="text-[10px] text-stone-500 block">
                  Displayed on security audit logs & failed auth records.
                </span>
              </div>

              {/* Module 3: Owner-Controlled Cashier Permission Overrides */}
              <div className="p-3 bg-white rounded-xl border border-stone-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h5 className="text-[11px] font-black text-stone-900 uppercase tracking-tight">
                    የካሸር ፈቃዶች (Cashier Permissions)
                  </h5>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-stone-100 text-stone-600">
                    POS-Only By Default
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  {/* Toggle 1: Add Stock */}
                  <label className="flex items-center justify-between cursor-pointer py-1 border-b border-stone-100">
                    <span className="text-stone-700 font-semibold text-[11px]">
                      አዲስ ዕቃ መመዝገብ ፍቀድ (+ Add Stock)
                    </span>
                    <input
                      type="checkbox"
                      checked={cashierPerms.canAddStock}
                      onChange={(e) => setCashierPerms((p) => ({ ...p, canAddStock: e.target.checked }))}
                      className="w-4 h-4 accent-boutique-600 rounded cursor-pointer"
                    />
                  </label>

                  {/* Toggle 2: Record Debt */}
                  <label className="flex items-center justify-between cursor-pointer py-1 border-b border-stone-100">
                    <span className="text-stone-700 font-semibold text-[11px]">
                      የደንበኛ ዕዳ መመዝገብ ፍቀድ (Debt Sales)
                    </span>
                    <input
                      type="checkbox"
                      checked={cashierPerms.canRecordDebt}
                      onChange={(e) => setCashierPerms((p) => ({ ...p, canRecordDebt: e.target.checked }))}
                      className="w-4 h-4 accent-boutique-600 rounded cursor-pointer"
                    />
                  </label>

                  {/* Toggle 3: View Stock */}
                  <label className="flex items-center justify-between cursor-pointer py-1">
                    <div className="leading-tight pr-2">
                      <span className="text-stone-700 font-semibold text-[11px] block">
                        የዕቃ ክምችት ብዛት ማየት ፍቀድ (Stock Count)
                      </span>
                      <span className="text-[10px] text-stone-400">
                        የግዢ ዋጋ ሳይታይ (Buying prices strictly hidden)
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={cashierPerms.canViewStock}
                      onChange={(e) => setCashierPerms((p) => ({ ...p, canViewStock: e.target.checked }))}
                      className="w-4 h-4 accent-boutique-600 rounded cursor-pointer shrink-0"
                    />
                  </label>
                </div>

                {/* Receipt Header & Optional VAT (15%) Configuration */}
                <div className="pt-2 border-t border-stone-200 space-y-2.5">
                  <p className="text-[10px] font-black text-stone-600 uppercase tracking-wider">
                    🧾 Receipt &amp; Tax Settings (የደረሰኝ እና ታክስ ቅንብር)
                  </p>
                  <div>
                    <label className="block text-[10px] font-bold text-stone-500 uppercase tracking-wider mb-1">
                      Boutique Location (የሱቅ አድራሻ - On Receipt Header)
                    </label>
                    <input
                      type="text"
                      value={storeLocationInput}
                      onChange={(e) => setStoreLocationInput(e.target.value)}
                      placeholder="Addis Ababa, Ethiopia"
                      className="w-full px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-bold text-stone-900 focus:ring-2 focus:ring-boutique-400 focus:outline-none"
                    />
                  </div>
                  <label className="flex items-center justify-between gap-2 bg-white px-2.5 py-2 rounded-lg border border-stone-200 cursor-pointer">
                    <div>
                      <span className="text-stone-700 font-semibold text-[11px] block">
                        Include 15% Tax (VAT) on Receipts
                      </span>
                      <span className="text-[10px] text-stone-400">
                        Default OFF · Adds Tax (15%) line on Checkout &amp; Thermal Receipt
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={enableVatTaxInput}
                      onChange={(e) => setEnableVatTaxInput(e.target.checked)}
                      className="w-4 h-4 accent-boutique-600 rounded cursor-pointer shrink-0"
                    />
                  </label>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSavePins}
                className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold transition active-press flex items-center justify-center space-x-1.5 ${
                  pinSavedFeedback
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-900 hover:bg-stone-800 text-white'
                }`}
              >
                {pinSavedFeedback ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Saved! (የይለፍ ቃሎችና ፈቃዶች ተመዝግበዋል)</span>
                  </>
                ) : (
                  <span>Save Security PINs & Cashier Permissions</span>
                )}
              </button>
            </div>
          )}

          {/* Security & Activity Audit (የደህንነት ኦዲት መዝገብ) Button */}
          {!isPartnerView && isOwnerMode && (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setAuditModalOpen(true);
              }}
              className="w-full p-3.5 bg-stone-900 hover:bg-stone-800 text-white rounded-2xl border border-stone-700 text-left transition active-press flex items-center justify-between shadow-2xs"
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold shadow-xs shrink-0 border border-amber-500/30">
                  <ShieldAlert className="w-5 h-5 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center space-x-1.5 flex-wrap">
                    <h4 className="font-black text-xs text-white truncate">
                      Security & Activity Audit (የደህንነት ኦዲት)
                    </h4>
                    <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      Immutable
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400 font-medium truncate">
                    የሰራተኞች የይለፍ ቃል፣ የዋጋ ቅናሽና የብድር ኦዲት መዝገብ
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-stone-400 shrink-0 ml-2" />
            </button>
          )}

          {/* Merchant Referral & Free Month CTA */}
          {!isPartnerView && (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setReferralInviteOpen(true);
              }}
              className="w-full p-3.5 bg-gradient-to-r from-amber-500/15 via-boutique-500/10 to-amber-500/15 rounded-2xl border border-amber-300 hover:border-amber-400 text-left transition active-press flex items-center justify-between shadow-2xs"
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center font-bold shadow-xs shrink-0">
                  <Gift className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center space-x-1.5 flex-wrap">
                    <h4 className="font-black text-xs text-stone-900 truncate">
                      ጓደኛ ይጋብዙ (Invite a Merchant)
                    </h4>
                    <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-amber-400 text-stone-950">
                      30 Days Free
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600 font-medium truncate">
                    ጓደኛዎን ያስመዝግቡ፣ የአንድ ወር ነጻ አገልግሎት ያግኙ!
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-stone-400 shrink-0 ml-2" />
            </button>
          )}

          {/* Official Telegram Channel & Customer Support */}
          <div className="grid grid-cols-2 gap-2">
            <a
              href="https://t.me/BoutiqueposET"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playTapSound()}
              className="p-2.5 rounded-2xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-950 text-[11px] font-bold flex flex-col items-center text-center transition"
            >
              <span className="font-black text-sky-700">📢 Telegram Channel</span>
              <span className="text-[10px] text-stone-600">@BoutiqueposET</span>
            </a>
            <a
              href="https://t.me/Boutiquepos_et"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playTapSound()}
              className="p-2.5 rounded-2xl bg-boutique-50 hover:bg-boutique-100 border border-boutique-200 text-boutique-950 text-[11px] font-bold flex flex-col items-center text-center transition"
            >
              <span className="font-black text-boutique-700">💬 Customer Support</span>
              <span className="text-[10px] text-stone-600">@Boutiquepos_et</span>
            </a>
          </div>

          {/* Strict Data Privacy Box */}
          <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200 flex items-start space-x-2.5 text-xs text-stone-600">
            <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed">
              <strong>Private Shop Sandbox:</strong> All your inventory, supplier contacts, sales receipts, and debtor books are strictly isolated and encrypted for phone <strong>{currentTenant.phone}</strong>.
            </p>
          </div>

          {/* User Actions */}
          <div className="pt-2 border-t border-stone-200 space-y-2.5">
            {/* 1. Upgrade / Renew Subscription (Multi-Plan Selection Trigger) */}
            {!isPartnerView && (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  onClose();
                  setPaymentModalOpen(true);
                }}
                className="w-full py-3.5 px-4 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white font-extrabold text-xs shadow-md shadow-boutique-600/20 flex items-center justify-center space-x-2 active-press transition min-h-[46px]"
              >
                <CreditCard className="w-4 h-4" />
                <span>
                  {isPaid
                    ? 'Renew / Upgrade Subscription Plans'
                    : isPending
                    ? 'View Pending Payment Submission'
                    : 'Choose Subscription Plan & Upgrade'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </button>
            )}

            {/* Private Customization & White-Label CTA */}
            <PrivateCustomizationCTA />

            {/* Quick-Lock Counter (Passcode Lock) */}
            {!isPartnerView && (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  lockCounter();
                  onClose();
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-stone-900 text-white hover:bg-stone-800 font-bold text-xs flex items-center justify-center space-x-1.5 active-press transition"
              >
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                <span>Quick-Lock Counter (የይለፍ ቃል ቆልፍ)</span>
              </button>
            )}

            {/* Sign Out Action (Wipes device credentials, returns to Tier 1 AuthScreen) */}
            <button
              type="button"
              onClick={() => {
                playTapSound();
                logoutTenant();
                onClose();
              }}
              className="w-full py-2.5 px-3 rounded-xl border border-stone-300 text-stone-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 font-bold text-xs flex items-center justify-center space-x-1.5 active-press transition"
            >
              <LogOut className="w-3.5 h-3.5 text-stone-500" />
              <span>{isPartnerView ? 'Exit Partner View' : 'Sign Out (ከአካውንት ውጣ)'}</span>
            </button>

            {/* Legal Documents Link */}
            <div className="pt-2 flex items-center justify-center space-x-3 text-[11px] text-stone-500 font-medium">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setLegalModalTab('privacy');
                  setLegalModalOpen(true);
                }}
                className="hover:text-stone-900 underline"
              >
                Privacy Policy (የግላዊነት መመሪያ)
              </button>
              <span>&bull;</span>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setLegalModalTab('terms');
                  setLegalModalOpen(true);
                }}
                className="hover:text-stone-900 underline"
              >
                Terms (የአጠቃቀም ደንቦች)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Embedded Legal Modal */}
      <LegalModal
        isOpen={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
        initialTab={legalModalTab}
      />

      {/* Merchant Referral Engine Modal */}
      <ReferralInviteModal
        isOpen={referralInviteOpen}
        onClose={() => setReferralInviteOpen(false)}
      />

      {/* Security & Activity Audit Modal */}
      <SecurityAuditModal
        isOpen={auditModalOpen}
        onClose={() => setAuditModalOpen(false)}
      />
    </div>
  );
}
