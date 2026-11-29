import React from 'react';
import { useTenant } from '../context/TenantContext';
import { ShieldAlert, Store, Phone, LogOut } from 'lucide-react';
import { playTapSound } from '../utils/sound';

export default function BlockedUserScreen() {
  const { currentTenant, logoutTenant } = useTenant();

  return (
    <div className="fixed inset-0 z-50 bg-stone-950 flex flex-col items-center justify-between p-6 select-none animate-in fade-in duration-200">
      <div className="w-full max-w-sm flex-1 flex flex-col items-center justify-center text-center space-y-6">
        {/* Warning Icon with Pulse Ring */}
        <div className="relative">
          <div className="w-20 h-20 rounded-3xl bg-red-500/20 text-red-500 border border-red-500/40 flex items-center justify-center shadow-2xl shadow-red-500/20">
            <ShieldAlert className="w-10 h-10 animate-pulse text-red-400" />
          </div>
          <div className="absolute -inset-1 rounded-3xl border border-red-500/30 animate-ping pointer-events-none" />
        </div>

        {/* Shop Profile Context */}
        {currentTenant && (
          <div className="p-3 bg-stone-900/90 rounded-2xl border border-stone-800 text-stone-300 flex items-center space-x-2.5 max-w-xs mx-auto">
            <div className="w-8 h-8 rounded-xl bg-stone-800 text-stone-400 flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <div className="text-left min-w-0">
              <p className="text-xs font-black text-white truncate">{currentTenant.shopName}</p>
              <p className="text-[11px] font-mono text-stone-400">{currentTenant.phone}</p>
            </div>
          </div>
        )}

        {/* Required Amharic + English Headers */}
        <div className="space-y-2 max-w-xs">
          <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-red-950/80 text-red-400 border border-red-800/80">
            Account Suspended
          </span>
          <h1 className="text-lg sm:text-xl font-black text-white tracking-tight leading-snug">
            ⚠️ አካውንትዎ ለጊዜው ታግዷል<br />
            <span className="text-stone-400 text-sm font-semibold">(Account Temporarily Blocked)</span>
          </h1>
          <p className="text-xs text-stone-300 font-medium leading-relaxed pt-1">
            እባክዎ የደንበኞች አገልግሎትን በቴሌግራም ያነጋግሩ።<br />
            <span className="text-stone-400 text-[11px]">
              (Your account has been temporarily suspended. Please reach out to customer support to reactivate.)
            </span>
          </p>
        </div>

        {/* Action Button: Direct Telegram URL Blue Pill Button */}
        <div className="w-full pt-2">
          <a
            href="https://t.me/Boutiquepos_et"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-4 px-5 rounded-full bg-sky-500 hover:bg-sky-400 active:bg-sky-600 text-white font-black text-xs sm:text-sm shadow-xl shadow-sky-500/30 flex items-center justify-center space-x-2.5 active:scale-95 transition-all min-h-[52px]"
          >
            <span className="text-base">✈️</span>
            <span>Contact Customer Support (@Boutiquepos_et)</span>
          </a>
        </div>
      </div>

      {/* Explicit Sign Out Button */}
      <div className="w-full max-w-sm pt-4 border-t border-stone-800/60 text-center">
        <button
          type="button"
          onClick={() => {
            playTapSound();
            logoutTenant();
          }}
          className="text-xs text-stone-400 hover:text-stone-200 font-bold flex items-center justify-center space-x-1.5 mx-auto active-press transition py-2"
        >
          <LogOut className="w-3.5 h-3.5 text-stone-500" />
          <span>Sign Out of this Account (ከአካውንት ውጣ)</span>
        </button>
      </div>
    </div>
  );
}
