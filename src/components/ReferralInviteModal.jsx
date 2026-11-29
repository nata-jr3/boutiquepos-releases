import React, { useState } from 'react';
import { useTenant } from '../context/TenantContext';
import { useStore } from '../context/StoreContext';
import {
  X,
  Gift,
  Copy,
  Check,
  Send,
  Users,
  Calendar,
  Sparkles,
  ArrowRight,
  Store,
  CheckCircle2,
  Clock,
  ShieldCheck
} from 'lucide-react';
import { playTapSound, playSuccessChime } from '../utils/sound';

export default function ReferralInviteModal({ isOpen, onClose }) {
  const { currentTenant, getReferralStats, getTelegramReferralShareUrl } = useTenant();
  const { showToast } = useStore();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  if (!isOpen || !currentTenant) return null;

  const stats = getReferralStats(currentTenant);

  const handleCopyLink = () => {
    playSuccessChime();
    navigator.clipboard.writeText(stats.referralLink);
    setCopiedLink(true);
    if (showToast) showToast('የግብዣ ሊንክ ተቀድቷል! (Referral link copied)', 'success');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleCopyCode = () => {
    playSuccessChime();
    navigator.clipboard.writeText(stats.referralCode);
    setCopiedCode(true);
    if (showToast) showToast('የግብዣ ኮድ ተቀድቷል! (Referral code copied)', 'success');
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleShareTelegram = () => {
    playTapSound();
    const url = getTelegramReferralShareUrl(currentTenant);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[92vh] border border-stone-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-gradient-to-r from-boutique-600 to-boutique-700 text-white">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center font-bold text-white shadow-inner">
              <Gift className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-black text-white text-sm tracking-tight">
                ጓደኛ ይጋብዙ (Invite a Merchant)
              </h2>
              <p className="text-[11px] text-boutique-100 font-medium">
                የ30-ቀን ነጻ አገልግሎት ያግኙ
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center active-press transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Hero Promo Banner */}
          <div className="p-4 rounded-3xl bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-boutique-500/10 border border-amber-300/80 text-stone-900 space-y-2 relative overflow-hidden">
            <div className="flex items-start space-x-2.5">
              <span className="text-2xl">🎁</span>
              <div>
                <h3 className="font-black text-sm text-amber-950 leading-tight">
                  ጓደኛዎን ያስመዝግቡ፣ የአንድ ወር ነጻ አገልግሎት ያግኙ!
                </h3>
                <p className="text-xs text-amber-900 font-semibold mt-0.5">
                  Invite a Boutique, Earn 30 Days Free
                </p>
              </div>
            </div>
            <p className="text-xs text-stone-600 leading-relaxed pt-1 border-t border-amber-200/60">
              የልጆች ልብስ ወይም ጫማ መሸጫ ሱቅ ያላቸውን ጓደኞችዎን ይጋብዙ። ጓደኛዎ ተመዝግቦ የመጀመሪያ ክፍያውን ሲፈጽም ለርስዎ <strong>30 ተጨማሪ ነጻ ቀናት</strong> ወዲያውኑ ወደ አካውንትዎ ይታከላል!
            </p>
          </div>

          {/* Live Referral Stats Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-2xl bg-stone-50 border border-stone-200 text-center space-y-0.5">
              <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block flex items-center justify-center space-x-1">
                <Users className="w-3 h-3 text-boutique-600" />
                <span>የተመዘገቡ ሱቆች</span>
              </span>
              <p className="text-xl font-black text-stone-900">
                {stats.referredCount}
              </p>
              <span className="text-[10px] text-stone-500 block">Referred Shops</span>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-0.5">
              <span className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider block flex items-center justify-center space-x-1">
                <Calendar className="w-3 h-3 text-emerald-600" />
                <span>የተገኙ ነጻ ወራት</span>
              </span>
              <p className="text-xl font-black text-emerald-700">
                {stats.freeMonthsEarned}
              </p>
              <span className="text-[10px] text-emerald-800 font-medium block">
                Free Months Earned
              </span>
            </div>
          </div>

          {/* Referral Code Display */}
          <div className="p-3.5 bg-stone-100 rounded-2xl border border-stone-200 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-stone-700">የእርስዎ የግብዣ ኮድ (Your Referral Code):</span>
              <span className="text-[10px] text-stone-500 font-semibold uppercase">Personal Code</span>
            </div>
            <div className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-stone-300">
              <span className="font-mono font-black text-base tracking-widest text-boutique-700">
                {stats.referralCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="text-xs font-bold px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center space-x-1 active-press transition"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-stone-500" />}
                <span>{copiedCode ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Direct Share Link Box */}
          <div className="p-3.5 bg-stone-100 rounded-2xl border border-stone-200 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-stone-700">ቀጥታ የግብዣ ሊንክ (Direct Invite Link):</span>
            </div>
            <div className="flex items-center space-x-1.5 bg-white p-1.5 pl-3 rounded-xl border border-stone-300">
              <span className="text-xs font-mono text-stone-600 truncate flex-1 select-all">
                {stats.referralLink}
              </span>
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 py-1.5 rounded-lg bg-boutique-600 hover:bg-boutique-700 text-white text-xs font-bold shrink-0 flex items-center space-x-1 active-press transition shadow-2xs"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>
          </div>

          {/* One-Tap Telegram Share Button */}
          <button
            type="button"
            onClick={handleShareTelegram}
            className="w-full py-3.5 px-4 rounded-2xl bg-sky-500 hover:bg-sky-600 active:bg-sky-700 text-white font-black text-xs shadow-md shadow-sky-500/25 flex items-center justify-center space-x-2 active-press transition min-h-[48px]"
          >
            <Send className="w-4 h-4" />
            <span>✈️ Share Link via Telegram (በቴሌግራም አጋራ)</span>
          </button>

          {/* Referred Stores History (if any) */}
          {stats.referredShops && stats.referredShops.length > 0 && (
            <div className="pt-2 border-t border-stone-200 space-y-2">
              <h4 className="text-xs font-black text-stone-800 uppercase tracking-wider">
                የተጋበዙ ሱቆች ዝርዝር ({stats.referredShops.length})
              </h4>
              <div className="space-y-1.5">
                {stats.referredShops.map((shop) => {
                  const isPaidShop = shop.status === 'active_paid';
                  return (
                    <div
                      key={shop.id || shop.phone}
                      className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-extrabold text-stone-900">{shop.shopName}</p>
                        <p className="text-[10px] text-stone-500 font-mono">
                          {shop.phone ? `${shop.phone.slice(0, 4)}***${shop.phone.slice(-3)}` : 'Phone hidden'}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                          isPaidShop
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'bg-amber-100 text-amber-900 border-amber-300'
                        }`}
                      >
                        {isPaidShop ? '✅ 30 Days Credited' : '⏳ Trial Active'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
