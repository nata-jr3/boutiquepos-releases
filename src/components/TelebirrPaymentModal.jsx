import React, { useState, useEffect } from 'react';
import {
  useTenant,
  MASTER_TELEBIRR_ACCOUNT,
  SUBSCRIPTION_PLANS,
  DEFAULT_SUBSCRIPTION_PLAN,
  getSubscriptionPlans
} from '../context/TenantContext';
import {
  X,
  Copy,
  Check,
  Upload,
  Clock,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Zap
} from 'lucide-react';
import { compressImage } from '../utils/imageCompressor';
import { playTapSound, playSuccessChime, playWarningSound } from '../utils/sound';
import PrivateCustomizationCTA from './PrivateCustomizationCTA';
import confetti from 'canvas-confetti';

export default function TelebirrPaymentModal() {
  const {
    currentTenant,
    paymentModalOpen,
    setPaymentModalOpen,
    submitTelebirrPayment,
    paymentSubmissions,
    subscriptionPricing,
    isOnline
  } = useTenant();

  const [selectedPlanId, setSelectedPlanId] = useState('1_month');
  const [copied, setCopied] = useState(false);
  const [txId, setTxId] = useState('');
  const [receiptImage, setReceiptImage] = useState(null);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState('');
  const [countdownSeconds, setCountdownSeconds] = useState(600); // 10 minutes

  // Active plans dynamic to live pricing & current tenant history
  const subscriptionPlans = getSubscriptionPlans(currentTenant, paymentSubmissions, subscriptionPricing);
  const selectedPlan =
    subscriptionPlans.find((p) => p.id === selectedPlanId) || subscriptionPlans[0];

  // Live countdown timer for pending verification
  useEffect(() => {
    let timer;
    if (currentTenant?.status === 'pending_verification') {
      timer = setInterval(() => {
        setCountdownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    } else {
      setCountdownSeconds(600);
    }
    return () => clearInterval(timer);
  }, [currentTenant?.status]);

  if (!paymentModalOpen || !currentTenant) return null;

  const isPending = currentTenant.status === 'pending_verification';
  const isRejected = currentTenant.pendingPayment?.status === 'rejected';

  const handleCopyNumber = () => {
    playTapSound();
    navigator.clipboard.writeText(MASTER_TELEBIRR_ACCOUNT.phone);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCompressing(true);
    setError('');
    try {
      const compressed = await compressImage(file, 480, 0.5);
      setReceiptImage(compressed.dataUrl);
    } catch (err) {
      console.error(err);
      setError('Could not process screenshot image. Please try again.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!isOnline) {
      setError('Internet connection is required to upload receipt screenshot and submit Telebirr Transaction ID.');
      playWarningSound();
      return;
    }
    if (!txId.trim()) {
      setError('Please input your Telebirr Transaction ID.');
      playWarningSound();
      return;
    }

    const res = submitTelebirrPayment({
      txId,
      receiptImage,
      planId: selectedPlan.id
    });

    if (res.success) {
      playSuccessChime();
      try {
        confetti({ particleCount: 35, spread: 65, origin: { y: 0.6 } });
      } catch {}
    } else {
      playWarningSound();
      setError(res.message);
    }
  };

  const formatCountdown = (totalSec) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Calculate prospective expiry based on selected plan
  const calculateProspectiveExpiry = () => {
    const now = Date.now();
    let baseTime = now;
    if (
      currentTenant.status === 'active_paid' &&
      currentTenant.subscriptionEndsAt &&
      new Date(currentTenant.subscriptionEndsAt).getTime() > now
    ) {
      baseTime = new Date(currentTenant.subscriptionEndsAt).getTime();
    }
    const targetTime = baseTime + selectedPlan.days * 86400000;
    return new Date(targetTime).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 pt-[max(1rem,env(safe-area-inset-top))] sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[calc(100dvh-max(1.25rem,env(safe-area-inset-top)))] sm:max-h-[90vh] border border-stone-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center font-black shadow-xs text-xs">
              tele
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Subscription & Renewal Portal
              </h2>
              <p className="text-xs text-stone-500 font-medium">
                Choose a plan & submit Telebirr receipt
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              playTapSound();
              setPaymentModalOpen(false);
            }}
            className="w-8 h-8 rounded-full bg-stone-200/70 text-stone-700 flex items-center justify-center hover:bg-stone-300 transition active-press"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-4">
          {/* STATE A: Under Review (Countdown Timer) */}
          {isPending ? (
            <div className="text-center py-4 space-y-4 animate-in fade-in duration-150">
              <div className="w-16 h-16 rounded-3xl bg-purple-50 text-purple-700 flex items-center justify-center mx-auto shadow-inner border border-purple-200 animate-pulse">
                <Clock className="w-8 h-8 text-purple-700" />
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-300">
                  Verification in Progress
                </span>
                <h3 className="font-black text-stone-900 text-lg pt-1">
                  Payment Under Review
                </h3>
                <p className="text-xs text-stone-600 max-w-xs mx-auto leading-relaxed">
                  Manual Telebirr reconciliation takes a maximum of <strong>10 minutes</strong>. As soon as admin verifies your transfer, your boutique counter unlocks automatically.
                </p>
              </div>

              {/* Countdown Clock Display */}
              <div className="p-3.5 bg-purple-50/80 rounded-2xl border border-purple-200 inline-block px-6">
                <p className="text-[10px] font-bold text-purple-800 uppercase tracking-wider">
                  Review Clock
                </p>
                <p className="text-2xl font-black text-purple-950 font-mono">
                  {formatCountdown(countdownSeconds)}
                </p>
              </div>

              {/* Submitted Details Review Card */}
              <div className="bg-stone-50 rounded-2xl p-3.5 border border-stone-200 text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-stone-500 font-semibold">Selected Package:</span>
                  <span className="font-bold text-sky-800">
                    {currentTenant.pendingPayment?.planName || '1 Month'} ({currentTenant.pendingPayment?.planDays || 30} Days)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500 font-semibold">Transaction ID:</span>
                  <span className="font-mono font-black text-stone-900">
                    {currentTenant.pendingPayment?.txId || 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500 font-semibold">Amount Paid:</span>
                  <span className="font-bold text-emerald-700">
                    {(currentTenant.pendingPayment?.amount || 500).toLocaleString()} ETB
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500 font-semibold">Telebirr Recipient:</span>
                  <span className="font-mono font-bold text-stone-800">
                    {MASTER_TELEBIRR_ACCOUNT.displayName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500 font-semibold">Registered Phone:</span>
                  <span className="font-bold text-stone-800">
                    {currentTenant.phone}
                  </span>
                </div>
                {currentTenant.pendingPayment?.receiptImage && (
                  <div className="pt-2 border-t border-stone-200">
                    <p className="text-[11px] text-stone-500 font-semibold mb-1">
                      Uploaded Screenshot:
                    </p>
                    <img
                      src={currentTenant.pendingPayment.receiptImage}
                      alt="Receipt preview"
                      className="w-full max-h-36 object-contain rounded-xl border border-stone-300 bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Private Customization Promotion Banner */}
              <PrivateCustomizationCTA />

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setPaymentModalOpen(false);
                  }}
                  className="py-2.5 px-5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs active-press transition"
                >
                  Close & Wait for Approval
                </button>
              </div>
            </div>
          ) : (
            /* STATE B: Plan Picker & Payment Submission Form */
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Offline Warning Notice */}
              {!isOnline && (
                <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl flex items-center space-x-2 text-xs text-red-900 font-bold animate-in fade-in">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>Offline Mode: Connect to Wi-Fi or Mobile Data to submit Telebirr payment and upload receipt screenshot.</span>
                </div>
              )}

              {/* Payment Rejection Alert View (shown immediately if admin rejected) */}
              {isRejected && (
                <div className="p-4 bg-red-50 border-2 border-red-300 rounded-2xl space-y-2 text-left animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="flex items-center space-x-2 text-red-700 font-extrabold text-xs sm:text-sm">
                    <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
                    <span>Payment Rejected (Incorrect Transaction ID or Wrong Amount)</span>
                  </div>
                  <p className="text-xs text-red-800 leading-relaxed font-bold bg-white/70 p-2.5 rounded-xl border border-red-200">
                    "{currentTenant.pendingPayment?.rejectionReason || 'Please submit a valid Telebirr screen or payment.'}"
                  </p>
                  <p className="text-[11px] text-stone-600 font-medium">
                    Please submit a valid Telebirr screen or correct payment below to unlock your boutique counter:
                  </p>
                </div>
              )}

              {/* 1. FLEXIBLE MULTI-DURATION SUBSCRIPTION PICKER */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-black text-stone-800 uppercase tracking-wider">
                    1. Select Subscription Package:
                  </label>
                  <span className="text-[10px] font-bold text-stone-500">
                    Tiered Discounts
                  </span>
                </div>

                <div className="space-y-2">
                  {subscriptionPlans.map((plan) => {
                    const isSelected = selectedPlan.id === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setSelectedPlanId(plan.id);
                        }}
                        className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between active-press ${
                          isSelected
                            ? 'bg-sky-50/90 border-sky-500 shadow-sm ring-2 ring-sky-500/20'
                            : 'bg-white hover:bg-stone-50 border-stone-200 shadow-2xs'
                        }`}
                      >
                        <div className="flex items-center space-x-3">
                          <div
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition shrink-0 ${
                              isSelected ? 'border-sky-600 bg-sky-600 text-white' : 'border-stone-300 bg-white'
                            }`}
                          >
                            {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                          </div>

                          <div>
                            <div className="flex items-center space-x-1.5 flex-wrap">
                              <span className="font-black text-stone-900 text-xs sm:text-sm">
                                {plan.durationLabel} — {plan.priceETB.toLocaleString()} Birr
                              </span>
                              {plan.regularPriceETB && plan.regularPriceETB > plan.priceETB && (
                                <span className="text-[10px] text-stone-400 line-through font-mono">
                                  {plan.regularPriceETB.toLocaleString()} Birr
                                </span>
                              )}
                              {plan.badge && (
                                <span
                                  className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                    plan.badgeColor || 'bg-amber-100 text-amber-900 border-amber-300'
                                  }`}
                                >
                                  {plan.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-stone-500 font-medium">
                              +{plan.days} Days counter access ({plan.description})
                            </p>
                            {plan.note && (
                              <p className="text-[10px] text-boutique-700 font-bold mt-0.5">
                                💡 {plan.note}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0 ml-2">
                          <span className="font-black text-stone-900 text-sm">
                            {plan.priceETB.toLocaleString()}
                          </span>
                          <span className="text-[10px] text-stone-500 block font-bold">
                            ETB
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Dynamic Prospective Expiry Timeline */}
                <div className="p-3 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl border border-emerald-200 text-emerald-950 flex items-center justify-between text-xs font-semibold">
                  <div className="flex items-center space-x-2">
                    <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      New Expiry ({selectedPlan.durationLabel}):
                    </span>
                  </div>
                  <span className="font-black text-emerald-800 font-mono">
                    {calculateProspectiveExpiry()} (+{selectedPlan.days} Days)
                  </span>
                </div>
              </div>

              {/* 2. ENFORCED TELEBIRR RECIPIENT IDENTITY & COPY BLOCK */}
              <div className="p-4 bg-gradient-to-br from-sky-50 to-blue-50/50 rounded-2xl border border-sky-200 space-y-2.5 text-xs text-sky-950">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-sky-900 flex items-center space-x-1.5">
                    <span>2. Telebirr Payment Instructions</span>
                  </span>
                  <span className="font-black text-xs text-sky-700 bg-white px-2.5 py-0.5 rounded-full shadow-2xs border border-sky-200">
                    {selectedPlan.priceETB.toLocaleString()} ETB
                  </span>
                </div>

                {/* Explicit Required Copy Block */}
                <div className="p-3 bg-white rounded-xl border border-sky-200 text-sky-950 text-xs font-semibold space-y-2 shadow-2xs">
                  <p className="leading-relaxed">
                    Send <strong className="text-sky-700 font-black">{selectedPlan.priceETB.toLocaleString()} ETB</strong> via Telebirr to <strong className="text-stone-900 font-black">0904023737 (Natnael)</strong> and upload the Transaction ID & receipt below.
                  </p>

                  <div className="pt-2 border-t border-stone-100 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-stone-500 uppercase tracking-wider block font-bold">
                        Telebirr Recipient:
                      </span>
                      <span className="font-black text-sky-900 text-sm font-mono">
                        {MASTER_TELEBIRR_ACCOUNT.displayName}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyNumber}
                      className="py-1.5 px-3 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-800 text-xs font-bold active-press transition flex items-center space-x-1.5"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied 0904023737' : 'Copy Number'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {error && (
                <div className="p-3 bg-red-50 rounded-2xl border border-red-200 text-red-900 text-xs font-bold flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Form Input 1: Transaction ID */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  3. Telebirr Transaction ID (Mandatory):
                </label>
                <input
                  type="text"
                  value={txId}
                  onChange={(e) => setTxId(e.target.value)}
                  placeholder="e.g. TB-8849204A"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-300 font-bold text-sm bg-stone-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-sky-500 font-mono uppercase"
                  required
                />
              </div>

              {/* Form Input 2: Payment Receipt Screenshot */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  4. Upload Telebirr Receipt Screenshot:
                </label>

                <div className="border-2 border-dashed border-stone-300 rounded-2xl p-3 text-center bg-stone-50 hover:bg-stone-100 transition relative">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  {compressing ? (
                    <p className="text-xs font-bold text-stone-500 py-3">Compressing screenshot...</p>
                  ) : receiptImage ? (
                    <div className="space-y-2">
                      <img
                        src={receiptImage}
                        alt="Receipt"
                        className="max-h-36 mx-auto rounded-xl object-contain border border-stone-200 shadow-2xs bg-white"
                      />
                      <p className="text-[10px] font-bold text-emerald-700">✓ Screenshot attached and optimized (&lt;150KB)</p>
                    </div>
                  ) : (
                    <div className="py-2 text-stone-500 space-y-1">
                      <Upload className="w-6 h-6 mx-auto text-stone-400" />
                      <p className="text-xs font-bold text-stone-700">Tap to upload Telebirr receipt</p>
                      <p className="text-[10px]">Auto-compressed to under 150KB</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Form Input 3: Registered Shop Phone */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Registered Shop Phone:
                </label>
                <input
                  type="text"
                  value={currentTenant.phone}
                  readOnly
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-stone-200 font-bold text-sm bg-stone-100 text-stone-600 cursor-not-allowed"
                />
                <p className="text-[11px] text-stone-500 mt-1">
                  Notice: Your {selectedPlan.durationLabel} subscription (+{selectedPlan.days} days) will activate for this registered boutique account.
                </p>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={compressing || !isOnline}
                className={`w-full py-3.5 px-4 rounded-2xl font-extrabold text-xs shadow-md transition flex items-center justify-center space-x-2 min-h-[48px] ${
                  !isOnline || compressing
                    ? 'bg-stone-300 text-stone-500 cursor-not-allowed shadow-none'
                    : 'bg-sky-600 hover:bg-sky-700 text-white shadow-sky-600/30 active-press'
                }`}
              >
                <span>
                  {isOnline
                    ? `Submit ${selectedPlan.priceETB.toLocaleString()} ETB for Manual Verification`
                    : 'Internet Required to Submit Payment'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Private Customization Promotion Banner */}
              <PrivateCustomizationCTA className="mt-3" />
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
