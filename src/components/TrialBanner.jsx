import React from 'react';
import { useTenant } from '../context/TenantContext';
import { Sparkles, Clock, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { playTapSound } from '../utils/sound';

export default function TrialBanner() {
  const {
    currentTenant,
    trialDaysRemaining,
    subscriptionDaysRemaining,
    is3DayWarning,
    subscriptionPlans,
    setPaymentModalOpen
  } = useTenant();

  if (!currentTenant) return null;

  const lowestMonthly =
    Array.isArray(subscriptionPlans) && subscriptionPlans.length > 0
      ? Math.min(...subscriptionPlans.map((p) => Number(p.effectiveMonthlyETB || p.priceETB || 250)))
      : 250;
  const starterMonthly =
    Array.isArray(subscriptionPlans) && subscriptionPlans.length > 0
      ? Number(subscriptionPlans[0]?.priceETB || 500)
      : 500;

  const isTrial = currentTenant.status === 'trial';
  const isPaid = currentTenant.status === 'active_paid';
  const isPending = currentTenant.status === 'pending_verification';

  if (!isTrial && !isPaid && !isPending) return null;

  const bannerBg = isTrial
    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 border-amber-600'
    : isPending
    ? 'bg-gradient-to-r from-purple-700 to-purple-900 text-white border-purple-900'
    : is3DayWarning
    ? 'bg-gradient-to-r from-amber-600 to-amber-700 text-white border-amber-800'
    : 'bg-emerald-800 text-emerald-100 border-emerald-900';

  return (
    <div className={`px-3.5 py-1.5 text-xs font-bold border-b transition-colors ${bannerBg}`}>
      <div className="max-w-md mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-1.5 min-w-0 pr-2">
          {isTrial && (
            <>
              <Clock className="w-3.5 h-3.5 text-stone-950 shrink-0" />
              <span className="truncate">
                Trial: <strong>{trialDaysRemaining}d left</strong> &middot; From {lowestMonthly} ETB/mo ({starterMonthly} ETB/1mo)
              </span>
            </>
          )}

          {isPending && (
            <>
              <span className="w-2 h-2 rounded-full bg-purple-300 animate-pulse shrink-0" />
              <span className="truncate text-[11px]">
                Telebirr Reviewing (Tx: {currentTenant.pendingPayment?.txId || 'Pending'})
              </span>
            </>
          )}

          {isPaid && is3DayWarning && (
            <>
              <AlertTriangle className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              <span className="truncate">
                Expires in <strong>{subscriptionDaysRemaining} Days</strong> (Renew via Telebirr)
              </span>
            </>
          )}

          {isPaid && !is3DayWarning && (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="truncate">
                Subscription Active: <strong>{subscriptionDaysRemaining} Days Remaining</strong>
              </span>
            </>
          )}
        </div>

        <button
          onClick={() => {
            playTapSound();
            setPaymentModalOpen(true);
          }}
          className={`shrink-0 py-0.5 px-2.5 rounded-full text-[10px] font-black uppercase tracking-wider transition active-press flex items-center space-x-1 ${
            isTrial
              ? 'bg-stone-900 text-white hover:bg-stone-800'
              : isPending
              ? 'bg-white text-purple-900 hover:bg-purple-100'
              : is3DayWarning
              ? 'bg-white text-amber-900 hover:bg-amber-100'
              : 'bg-emerald-900 text-emerald-200 border border-emerald-700 hover:bg-emerald-950'
          }`}
        >
          <span>{isTrial ? 'Upgrade Plans' : isPending ? 'Check Status' : is3DayWarning ? 'Renew Now' : 'Extend'}</span>
          <ArrowRight className="w-2.5 h-2.5" />
        </button>
      </div>
    </div>
  );
}
