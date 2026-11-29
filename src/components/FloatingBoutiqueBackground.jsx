import React from 'react';

/**
 * FloatingBoutiqueBackground
 * Ambient floating motion graphics for Children's Boutique branding
 * Features cute vector silhouettes of rompers, sneakers, hangers, bibs, and sparkle stars.
 * Uses pure CSS keyframes confined strictly to outer margins (pointer-events: none).
 */
export default function FloatingBoutiqueBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none"
    >
      <style>{`
        @keyframes float-gentle-1 {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
          }
          50% {
            transform: translateY(-14px) rotate(3deg);
          }
        }
        @keyframes float-gentle-2 {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
          }
          50% {
            transform: translateY(-16px) rotate(-3deg);
          }
        }
        @keyframes float-gentle-3 {
          0%, 100% {
            transform: translateY(0px) rotate(-2deg);
          }
          50% {
            transform: translateY(-12px) rotate(2.5deg);
          }
        }
        @keyframes float-sparkle {
          0%, 100% {
            opacity: 0.14;
            transform: scale(0.9) rotate(0deg);
          }
          50% {
            opacity: 0.28;
            transform: scale(1.1) rotate(15deg);
          }
        }
        .anim-float-1 {
          animation: float-gentle-1 5.2s ease-in-out infinite;
        }
        .anim-float-2 {
          animation: float-gentle-2 6.4s ease-in-out infinite;
        }
        .anim-float-3 {
          animation: float-gentle-3 4.8s ease-in-out infinite;
        }
        .anim-sparkle {
          animation: float-sparkle 3.8s ease-in-out infinite;
        }
      `}</style>

      {/* LEFT MARGIN GRAPHICS (Pushed to extreme left 1% - 10%) */}
      <div className="absolute top-0 bottom-0 left-0 w-20 sm:w-32 lg:w-48 overflow-visible">
        {/* 1. Baby Romper / Onesie (Top Left) */}
        <div
          className="absolute top-20 sm:top-28 left-2 sm:left-6 lg:left-10 anim-float-1 text-[#9E3B29] opacity-20"
          style={{ animationDelay: '0s' }}
        >
          <svg className="w-12 h-12 sm:w-16 sm:h-16" viewBox="0 0 64 64" fill="currentColor">
            {/* Cute Baby Onesie / Romper */}
            <path d="M22 6C22 6 25 12 32 12C39 12 42 6 42 6L54 16L48 24L44 21V44C44 47 41 50 38 50H36V56C36 57.1 35.1 58 34 58H30C28.9 58 28 57.1 28 56V50H26C23 50 20 47 20 44V21L16 24L10 16L22 6Z" />
            <circle cx="32" cy="24" r="2" fill="#FFFFFF" />
            <circle cx="32" cy="32" r="2" fill="#FFFFFF" />
            <circle cx="32" cy="40" r="2" fill="#FFFFFF" />
          </svg>
        </div>

        {/* 2. Boutique Clothes Hanger (Mid Left) */}
        <div
          className="absolute top-80 sm:top-96 left-3 sm:left-8 lg:left-14 anim-float-2 text-[#D97706] opacity-18 hidden sm:block"
          style={{ animationDelay: '1.2s' }}
        >
          <svg className="w-10 h-10 sm:w-14 sm:h-14" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            {/* Hanger Hook */}
            <path d="M32 18C32 13 36 10 39 12C42 14 40 18 36 18C33 18 32 20 32 22" />
            {/* Hanger Body */}
            <path d="M32 22L10 38C8 39.5 9 43 11.5 43H52.5C55 43 56 39.5 54 38L32 22Z" fill="currentColor" fillOpacity="0.1" />
            <path d="M12 43H52" />
          </svg>
        </div>

        {/* 3. Toddler Sneaker / Bootie (Lower Mid Left) */}
        <div
          className="absolute top-[580px] sm:top-[680px] left-2 sm:left-6 lg:left-12 anim-float-3 text-[#059669] opacity-20"
          style={{ animationDelay: '0.6s' }}
        >
          <svg className="w-11 h-11 sm:w-14 sm:h-14" viewBox="0 0 64 64" fill="currentColor">
            {/* Cute Toddler Bootie / Sneaker */}
            <path d="M14 26C14 23 16 20 20 20H26L30 24L38 27C44 28 50 32 52 38L53 43C53 47 50 50 46 50H16C12 50 10 47 10 43V38C10 34 14 30 14 26Z" />
            <rect x="8" y="48" width="48" height="5" rx="2.5" fill="currentColor" fillOpacity="0.6" />
            <path d="M24 24L26 30M30 26L32 32M36 28L38 34" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        {/* 4. Sparkle Fairy Dust Star (Left Floating) */}
        <div
          className="absolute top-44 sm:top-56 left-12 sm:left-24 lg:left-36 anim-sparkle text-[#F59E0B]"
          style={{ animationDelay: '0.4s' }}
        >
          <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0L14.5 9.5L24 12L14.5 14.5L12 24L9.5 14.5L0 12L9.5 9.5L12 0Z" />
          </svg>
        </div>

        {/* 5. Baby Bib (Bottom Left) */}
        <div
          className="absolute top-[880px] sm:top-[1050px] left-3 sm:left-8 lg:left-14 anim-float-1 text-[#0284C7] opacity-18 hidden lg:block"
          style={{ animationDelay: '1.8s' }}
        >
          <svg className="w-12 h-12" viewBox="0 0 64 64" fill="currentColor">
            <path d="M20 12C20 12 24 18 32 18C40 18 44 12 44 12C48 16 52 24 52 34C52 46 43 54 32 54C21 54 12 46 12 34C12 24 16 16 20 12Z" />
            <path d="M26 12C26 8 29 4 32 4C35 4 38 8 38 12" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle cx="32" cy="34" r="3" fill="#FFFFFF" />
          </svg>
        </div>
      </div>

      {/* RIGHT MARGIN GRAPHICS (Pushed to extreme right 1% - 10%) */}
      <div className="absolute top-0 bottom-0 right-0 w-20 sm:w-32 lg:w-48 overflow-visible">
        {/* 1. Cute Boutique Dress / Frock (Top Right) */}
        <div
          className="absolute top-24 sm:top-32 right-2 sm:right-6 lg:right-10 anim-float-2 text-[#E11D48] opacity-20"
          style={{ animationDelay: '0.8s' }}
        >
          <svg className="w-12 h-12 sm:w-16 sm:h-16" viewBox="0 0 64 64" fill="currentColor">
            {/* Little Party Dress */}
            <path d="M25 8C25 8 28 12 32 12C36 12 39 8 39 8L46 16L41 22L43 28H21L23 22L18 16L25 8Z" />
            <path d="M21 28L12 52C12 54 14 56 17 56H47C50 56 52 54 52 52L43 28H21Z" />
            {/* Cute Bow */}
            <circle cx="32" cy="28" r="2.5" fill="#FFFFFF" />
          </svg>
        </div>

        {/* 2. Sparkle Star (Top Right Floating) */}
        <div
          className="absolute top-48 sm:top-64 right-10 sm:right-20 lg:right-32 anim-sparkle text-[#9E3B29]"
          style={{ animationDelay: '1.5s' }}
        >
          <svg className="w-6 h-6 sm:w-7 sm:h-7" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0L14.5 9.5L24 12L14.5 14.5L12 24L9.5 14.5L0 12L9.5 9.5L12 0Z" />
          </svg>
        </div>

        {/* 3. Toddler Sneaker / Bootie (Mid Right) */}
        <div
          className="absolute top-84 sm:top-[420px] right-3 sm:right-8 lg:right-12 anim-float-3 text-[#D97706] opacity-20 hidden sm:block"
          style={{ animationDelay: '1.9s' }}
        >
          <svg className="w-12 h-12 sm:w-15 sm:h-15 -scale-x-100" viewBox="0 0 64 64" fill="currentColor">
            <path d="M14 26C14 23 16 20 20 20H26L30 24L38 27C44 28 50 32 52 38L53 43C53 47 50 50 46 50H16C12 50 10 47 10 43V38C10 34 14 30 14 26Z" />
            <rect x="8" y="48" width="48" height="5" rx="2.5" fill="currentColor" fillOpacity="0.6" />
            <path d="M24 24L26 30M30 26L32 32M36 28L38 34" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        {/* 4. Boutique Hanger (Lower Right) */}
        <div
          className="absolute top-[640px] sm:top-[740px] right-2 sm:right-6 lg:right-12 anim-float-1 text-[#0284C7] opacity-20"
          style={{ animationDelay: '0.3s' }}
        >
          <svg className="w-10 h-10 sm:w-14 sm:h-14" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M32 18C32 13 36 10 39 12C42 14 40 18 36 18C33 18 32 20 32 22" />
            <path d="M32 22L10 38C8 39.5 9 43 11.5 43H52.5C55 43 56 39.5 54 38L32 22Z" fill="currentColor" fillOpacity="0.1" />
            <path d="M12 43H52" />
          </svg>
        </div>

        {/* 5. Baby Romper (Bottom Right) */}
        <div
          className="absolute top-[920px] sm:top-[1120px] right-3 sm:right-8 lg:right-16 anim-float-2 text-[#059669] opacity-18 hidden lg:block"
          style={{ animationDelay: '2.1s' }}
        >
          <svg className="w-12 h-12" viewBox="0 0 64 64" fill="currentColor">
            <path d="M22 6C22 6 25 12 32 12C39 12 42 6 42 6L54 16L48 24L44 21V44C44 47 41 50 38 50H36V56C36 57.1 35.1 58 34 58H30C28.9 58 28 57.1 28 56V50H26C23 50 20 47 20 44V21L16 24L10 16L22 6Z" />
            <circle cx="32" cy="24" r="2" fill="#FFFFFF" />
            <circle cx="32" cy="34" r="2" fill="#FFFFFF" />
          </svg>
        </div>
      </div>
    </div>
  );
}
