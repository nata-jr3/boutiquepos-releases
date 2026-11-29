import React, { useEffect } from 'react';
import { useTenant } from '../context/TenantContext';
import { useStore } from '../context/StoreContext';
import { Check, CheckCircle2, Trash2 } from 'lucide-react';
import { playSuccessChime, playTapSound } from '../utils/sound';
import confetti from 'canvas-confetti';

export default function ActivationWelcomeModal() {
  const { activationPromptOpen, setActivationPromptOpen, currentTenant } = useTenant();
  const { clearDemoDataForLiveShop, showToast } = useStore();

  useEffect(() => {
    if (activationPromptOpen) {
      playSuccessChime();
      try {
        confetti({
          particleCount: 70,
          spread: 85,
          origin: { y: 0.5 }
        });
      } catch {}
    }
  }, [activationPromptOpen]);

  if (!activationPromptOpen) return null;

  const handleClearDemoData = () => {
    playSuccessChime();
    clearDemoDataForLiveShop();
    setActivationPromptOpen(false);
    showToast('Demo sandbox cleared! Your boutique counter is ready for real stock.', 'success');
  };

  const handleKeepDemoItems = () => {
    playTapSound();
    setActivationPromptOpen(false);
    showToast('Demo sandbox retained. You can start selling and adding stock anytime!', 'info');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-sm rounded-3xl shadow-float overflow-hidden flex flex-col border border-stone-200 text-center p-6 space-y-4 animate-in zoom-in-95 duration-200">
        {/* Spinning "Circle Success Green Right ✔" badge */}
        <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-emerald-500/25 animate-ping" />
          <div className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/40 transform hover:scale-105 transition">
            <Check className="w-10 h-10 stroke-[3.5] text-white" />
          </div>
        </div>

        <div className="space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
            Payment Verified &middot; 30 Days Unlocked
          </span>
          <h2 className="text-xl font-black text-stone-900 pt-1">
            Subscription Activated!
          </h2>
          <p className="text-xs text-stone-600 leading-relaxed font-medium">
            Your boutique counter for <strong>{currentTenant?.shopName || 'your boutique'}</strong> is now live and fully unlocked.
          </p>
        </div>

        {/* Clear Demo Prompt Card */}
        <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 text-left text-xs space-y-1.5">
          <p className="font-bold text-stone-900">
            Setup Live Boutique Inventory:
          </p>
          <p className="text-[11px] text-stone-600 leading-relaxed">
            Would you like to clear the sample clothes, shoes, and test receipts so you start with an empty catalog for your actual stock?
          </p>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={handleClearDemoData}
            className="w-full py-3.5 px-4 rounded-2xl bg-boutique-600 hover:bg-boutique-700 text-white font-extrabold text-xs shadow-md shadow-boutique-600/30 flex items-center justify-center space-x-2 active-press transition min-h-[48px]"
          >
            <Trash2 className="w-4 h-4" />
            <span>Wipe Demo Sandbox Data</span>
          </button>

          <button
            type="button"
            onClick={handleKeepDemoItems}
            className="w-full py-2.5 px-4 rounded-2xl border border-stone-300 text-stone-700 hover:bg-stone-100 font-bold text-xs flex items-center justify-center space-x-1.5 active-press transition min-h-[44px]"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Keep Demo Data</span>
          </button>
        </div>
      </div>
    </div>
  );
}
