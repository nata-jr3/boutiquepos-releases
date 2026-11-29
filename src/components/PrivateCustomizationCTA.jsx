import React from 'react';
import { Sparkles, MessageCircle, ArrowRight } from 'lucide-react';
import { playTapSound } from '../utils/sound';

export default function PrivateCustomizationCTA({ className = '' }) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br from-stone-950 via-boutique-950 to-stone-900 text-white border border-amber-500/30 shadow-md ${className}`}
    >
      {/* Subtle background glow effect */}
      <div className="absolute -right-10 -bottom-10 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute -left-10 -top-10 w-32 h-32 bg-boutique-500/10 rounded-full blur-2xl pointer-events-none" />

      <div className="relative z-10 space-y-2.5 text-left">
        {/* Badge */}
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-black uppercase tracking-wider">
          <Sparkles className="w-3 h-3 text-amber-400" />
          <span>Private Solution & White-Label</span>
        </div>

        {/* Title */}
        <h4 className="font-black text-sm text-white leading-snug">
          ለግል አገልግሎት ብቻ ማበጀትና መጠቀም ይፈልጋሉ?
          <span className="block text-xs font-semibold text-stone-300 mt-0.5">
            (Want to customize this system for private, custom use?)
          </span>
        </h4>

        {/* Subtext */}
        <p className="text-[11px] text-stone-300 leading-relaxed">
          ያግኙን! የእርስዎን ልዩ ፍላጎት መሰረት አድርገን እናበጃለን።
          <span className="block text-[10px] text-stone-400 mt-0.5">
            (Reach out! We customize the software based on your specific boutique and brand requirements.)
          </span>
        </p>

        {/* Action Button */}
        <div className="pt-1">
          <a
            href="https://t.me/Boutiquepos_et"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playTapSound()}
            className="w-full py-2.5 px-3.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-extrabold text-xs shadow-md shadow-sky-600/30 flex items-center justify-center space-x-2 active-press transition min-h-[44px]"
          >
            <svg className="w-4 h-4 fill-white shrink-0" viewBox="0 0 24 24">
              <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.197 1.006.128.832.946z" />
            </svg>
            <span>Contact Us on Telegram (@Boutiquepos_et)</span>
            <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
