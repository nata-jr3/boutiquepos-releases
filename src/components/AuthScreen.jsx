import React, { useState } from 'react';
import { useTenant, MASTER_TELEBIRR_ACCOUNT } from '../context/TenantContext';
import {
  Store,
  Sparkles,
  Phone,
  Lock,
  User,
  ShoppingBag,
  ArrowRight,
  Shield,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  WifiOff,
  X,
  Copy,
  Check,
  ExternalLink,
  Gift
} from 'lucide-react';
import { playTapSound, playSuccessChime, playWarningSound } from '../utils/sound';

export default function AuthScreen({ initialMode = 'login', onClose } = {}) {
  const { loginTenant, registerTenant, isOnline } = useTenant();

  const [mode, setMode] = useState(initialMode); // 'login' | 'register'
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [referredBy, setReferredBy] = useState(() => {
    if (typeof window !== 'undefined') {
      const urlRef = new URLSearchParams(window.location.search).get('ref');
      return urlRef || localStorage.getItem('boutique_referred_by_code') || '';
    }
    return '';
  });
  const [error, setError] = useState('');
  const [isDeviceClaimed, setIsDeviceClaimed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeviceBlockedModal, setShowDeviceBlockedModal] = useState(false);
  const [blockedInfo, setBlockedInfo] = useState({ existingPhone: '', trialEndsAt: null });
  const [copiedPhone, setCopiedPhone] = useState(false);

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    setError('');
    const cleanPhone = phone.trim();
    if (!cleanPhone) {
      setError('Please enter your phone number.');
      playWarningSound();
      return;
    }
    if (!pin.trim()) {
      setError('Please enter your 4-digit security PIN.');
      playWarningSound();
      return;
    }

    const res = loginTenant(cleanPhone, pin);
    if (!res.success) {
      playWarningSound();
      setError(res.message);
    } else {
      playSuccessChime();
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isOnline) {
      setError('Internet connection required to create a new boutique account and setup 4-digit PIN. Please turn on Wi-Fi or Mobile Data.');
      playWarningSound();
      return;
    }
    if (!shopName.trim() || !ownerName.trim() || !phone.trim() || !pin.trim()) {
      setError('Please complete all registration fields.');
      playWarningSound();
      return;
    }

    if (pin.trim().length < 4) {
      setError('Security PIN must be at least 4 digits.');
      playWarningSound();
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await registerTenant({ shopName, ownerName, phone, pin, referredBy });
      if (!res.success) {
        playWarningSound();
        if (res.code === 'TRIAL_EXPIRED_DEVICE' || res.code === 'TRIAL_ALREADY_CLAIMED') {
          setIsDeviceClaimed(true);
          setBlockedInfo({
            existingPhone: res.existingPhone || '',
            trialEndsAt: res.trialEndsAt || null
          });
          setShowDeviceBlockedModal(true);
        } else {
          setError(res.message);
        }
      } else {
        playSuccessChime();
      }
    } catch (err) {
      playWarningSound();
      setError(err?.message || 'Registration failed. Please check internet connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col justify-between py-8 px-4 selection:bg-boutique-200 relative">
      {onClose && (
        <div className="w-full max-w-md mx-auto flex justify-end pt-1">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-stone-200 shadow-2xs text-stone-600 hover:text-stone-900 text-xs font-bold transition active-press"
          >
            <X className="w-4 h-4" />
            <span>ወደ መነሻ ተመለስ (Back)</span>
          </button>
        </div>
      )}
      <div className="w-full max-w-md mx-auto space-y-6">
        {/* Boutique SaaS Hero Header */}
        <div className="text-center space-y-2.5 pt-4">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-boutique-500 to-boutique-700 text-white flex items-center justify-center mx-auto shadow-float">
            <Store className="w-9 h-9 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-stone-900 tracking-tight">
              Boutique<span className="text-boutique-600">POS</span> Cloud
            </h1>
            <p className="text-xs font-semibold text-stone-500">
              Mobile-First Visual Retail POS & Stock ERP
            </p>
          </div>
        </div>

        {/* Auth Mode Segmented Toggle */}
        <div className="bg-white p-1 rounded-2xl border border-stone-200 shadow-2xs flex">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setMode('login');
              setError('');
            }}
            className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold transition-all active-press ${
              mode === 'login'
                ? 'bg-boutique-600 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Sign In to Shop
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setMode('register');
              setError('');
            }}
            className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold transition-all active-press flex items-center justify-center space-x-1 ${
              mode === 'register'
                ? 'bg-boutique-600 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Start 7-Day Trial</span>
          </button>
        </div>

        {/* Form Container */}
        <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-soft space-y-5">
          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs font-bold space-y-2 animate-in fade-in">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{error}</span>
              </div>
              {isDeviceClaimed && (
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setMode('login');
                    setError('');
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-boutique-600 text-white font-black text-xs shadow-xs active-press"
                >
                  Sign In to Existing Boutique
                </button>
              )}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  Phone Number:
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3.5 top-3.5 text-stone-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09XXXXXXXX"
                    className="w-full pl-10 pr-3.5 py-3 rounded-2xl border border-stone-300 font-bold text-sm bg-stone-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
                    autoComplete="tel"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  4-Digit Security PIN:
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-stone-400" />
                  <input
                    type="password"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Enter your PIN"
                    className="w-full pl-10 pr-3.5 py-3 rounded-2xl border border-stone-300 font-bold text-sm bg-stone-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500 tracking-widest"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-boutique-600 hover:bg-boutique-700 text-white font-black text-xs shadow-md shadow-boutique-600/30 flex items-center justify-center space-x-2 active-press transition min-h-[48px]"
              >
                <span>Enter Your Counter</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setMode('register');
                    setError('');
                  }}
                  className="text-xs text-stone-500 hover:text-boutique-600 font-semibold"
                >
                  New boutique owner? <span className="underline font-bold text-boutique-700">Start 7-Day Free Trial</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              {!isOnline && (
                <div className="p-3.5 bg-red-50 rounded-2xl border border-red-200 text-red-900 text-xs font-bold space-y-1">
                  <div className="flex items-center space-x-2">
                    <WifiOff className="w-4 h-4 text-red-600 shrink-0" />
                    <span>Registration Requires Internet</span>
                  </div>
                  <p className="text-[11px] text-red-700 font-medium">
                    Internet connection is required to create a new boutique account and setup your 4-digit PIN. Please turn on Wi-Fi or Mobile Data.
                  </p>
                </div>
              )}

              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-amber-900 text-xs space-y-1">
                <span className="font-extrabold flex items-center space-x-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>7-Day Free Trial Included</span>
                </span>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Start selling immediately with visual camera capture, Merkato & Shein tracking, credit book, and WhatsApp receipts.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Boutique / Shop Name:
                </label>
                <div className="relative">
                  <ShoppingBag className="w-4 h-4 absolute left-3.5 top-3.5 text-stone-400" />
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g. Little Sunshine Boutique"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-stone-300 font-bold text-sm bg-stone-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Shop Owner Full Name:
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-3.5 text-stone-400" />
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g. Sara Hailu"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-stone-300 font-bold text-sm bg-stone-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Phone Number:
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3.5 top-3.5 text-stone-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09XXXXXXXX"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-stone-300 font-bold text-sm bg-stone-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Choose 4-Digit Security PIN:
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-stone-400" />
                  <input
                    type="password"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="e.g. 1234"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-stone-300 font-bold text-sm bg-stone-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500 tracking-widest"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Referral Code (Optional / የጓደኛ ግብዣ ኮድ):
                </label>
                <div className="relative">
                  <Gift className="w-4 h-4 absolute left-3.5 top-3.5 text-stone-400" />
                  <input
                    type="text"
                    value={referredBy}
                    onChange={(e) => setReferredBy(e.target.value.toUpperCase())}
                    placeholder="e.g. BOLE-4921"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-stone-300 font-bold text-sm bg-stone-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500 uppercase tracking-wider"
                  />
                </div>
                {referredBy && (
                  <p className="text-[11px] text-emerald-700 font-bold mt-1 flex items-center space-x-1">
                    <span>🎁 የጓደኛ ግብዣ ተካቷል: {referredBy}</span>
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={!isOnline || isSubmitting}
                className={`w-full py-3.5 rounded-2xl font-black text-xs shadow-md flex items-center justify-center space-x-2 transition min-h-[48px] ${
                  !isOnline || isSubmitting
                    ? 'bg-stone-300 text-stone-500 cursor-not-allowed shadow-none'
                    : 'bg-boutique-600 hover:bg-boutique-700 text-white shadow-boutique-600/30 active-press'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-stone-500 border-t-transparent rounded-full animate-spin" />
                    <span>Verifying Device & Activating...</span>
                  </>
                ) : (
                  <>
                    <span>{isOnline ? 'Activate Free Trial' : 'Internet Required to Register'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setMode('login');
                    setError('');
                  }}
                  className="text-xs text-stone-500 hover:text-boutique-600 font-semibold"
                >
                  Already have an account? <span className="underline font-bold text-boutique-700">Sign In</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Clickable Telegram Channel & Customer Support */}
        <div className="pt-1 space-y-2">
          <a
            href="https://t.me/Boutiquepos_et"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-4 rounded-2xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-950 text-xs font-bold flex items-center justify-center space-x-2.5 shadow-2xs active-press transition"
          >
            <div className="w-5 h-5 rounded-full bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-2xs">
              <svg className="w-3 h-3 fill-white" viewBox="0 0 24 24">
                <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.197 1.006.128.832.946z" />
              </svg>
            </div>
            <span>Customer Support on Telegram: <strong className="underline text-sky-700">@Boutiquepos_et</strong></span>
          </a>

          <a
            href="https://t.me/BoutiqueposET"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2.5 px-4 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 text-xs font-bold flex items-center justify-center space-x-2 shadow-2xs active-press transition"
          >
            <span>📢 Official Telegram Channel (Updates &amp; Guides): <strong className="underline text-boutique-700">@BoutiqueposET</strong></span>
          </a>
        </div>

        {/* Security & Multi-Tenant Isolation Guarantee */}
        <div className="p-3 bg-stone-200/50 rounded-2xl flex items-center justify-center space-x-2 text-[11px] text-stone-600 font-semibold">
          <Shield className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>Strict Single-Tenant Data Isolation &bull; Ethiopian Birr (ETB)</span>
        </div>
      </div>

      {/* Universal Hardware Fingerprint Trial Blocked Modal */}
      {showDeviceBlockedModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col border-2 border-amber-500 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="bg-gradient-to-br from-amber-600 via-stone-900 to-amber-950 text-white p-5 sm:p-6 text-center relative">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowDeviceBlockedModal(false);
                }}
                className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition active-press"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-3 border border-amber-400/30 shadow-inner">
                <AlertTriangle className="w-7 h-7 text-amber-400 animate-pulse" />
              </div>

              <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/30 text-amber-200 border border-amber-500/40">
                Universal Device Verification
              </span>

              <h2 className="text-base sm:text-lg font-black tracking-tight mt-2 text-white leading-snug">
                ⚠️ ይህ ስልክ ከዚህ በፊት የነጻ ሙከራውን ተጠቅሟል!
              </h2>
              <p className="text-[11px] text-amber-200/90 font-medium mt-1">
                (This Android device has already used the free trial.)
              </p>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 space-y-4 text-stone-800">
              <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-950 space-y-1.5 leading-relaxed">
                <p className="font-extrabold text-amber-900">
                  የነጻ የ 7-ቀን ሙከራ ገደብ ደርሰዋል
                </p>
                <p className="text-[11px] text-amber-800">
                  ይህ መሳሪያ (ስልክ) ቀደም ሲል የነጻ የ 7 ቀን ሙከራውን ተጠቅሟል። የሱቅዎን ሽያጭ እና የሂሳብ መዝገብ ወዲያውኑ ለመክፈት እባክዎ መደበኛውን የቴሌብር ምዝገባ ክፍያ (800 ብር/ወር) በመክፈል ያግብሩ።
                </p>
              </div>

              {/* Strict Telebirr Payment Card */}
              <div className="p-4 bg-stone-900 text-white rounded-2xl border border-stone-800 space-y-3 shadow-inner">
                <div className="flex items-center justify-between text-xs font-bold text-stone-400">
                  <span>ኦፊሴላዊ የቴሌብር ክፍያ አድራሻ</span>
                  <span className="text-amber-400 font-black">800 ETB / Month</span>
                </div>

                <div className="bg-stone-800/90 p-3 rounded-xl border border-stone-700 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-stone-400 font-bold">Telebirr Recipient</p>
                    <p className="text-sm font-black text-white">{MASTER_TELEBIRR_ACCOUNT.displayName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      navigator.clipboard.writeText(MASTER_TELEBIRR_ACCOUNT.phone);
                      setCopiedPhone(true);
                      setTimeout(() => setCopiedPhone(false), 2000);
                    }}
                    className="py-1.5 px-3 rounded-lg bg-boutique-600 hover:bg-boutique-700 text-white text-xs font-bold flex items-center space-x-1.5 active-press transition"
                  >
                    {copiedPhone ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-[11px] text-stone-300 leading-relaxed">
                  ወደ <strong>{MASTER_TELEBIRR_ACCOUNT.phone} ({MASTER_TELEBIRR_ACCOUNT.name})</strong> በቴሌብር 800 ብር ከላኩ በኋላ የደረሰኝ ስክሪንሾት በቴሌግራም በመላክ አካውንትዎን በደቂቃዎች ውስጥ ማስጀመር ይችላሉ።
                </p>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setShowDeviceBlockedModal(false);
                    setMode('login');
                    if (blockedInfo.existingPhone) {
                      setPhone(blockedInfo.existingPhone);
                    }
                    setError('');
                  }}
                  className="w-full py-3.5 px-4 rounded-2xl bg-boutique-600 hover:bg-boutique-700 text-white font-black text-xs shadow-md shadow-boutique-600/30 flex items-center justify-center space-x-2 active-press transition min-h-[48px]"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>ወደ ነበረው ሱቅ ግባ (Sign In to Existing Shop)</span>
                </button>

                <a
                  href="https://t.me/Boutiquepos_et"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-2xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-950 text-xs font-bold flex items-center justify-center space-x-2 active-press transition"
                >
                  <div className="w-4 h-4 rounded-full bg-sky-500 text-white flex items-center justify-center shrink-0">
                    <svg className="w-2.5 h-2.5 fill-white" viewBox="0 0 24 24">
                      <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.197 1.006.128.832.946z" />
                    </svg>
                  </div>
                  <span>ደረሰኝ ለመላክ Telegram አናግሩን (@Boutiquepos_et)</span>
                  <ExternalLink className="w-3.5 h-3.5 text-sky-600" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
