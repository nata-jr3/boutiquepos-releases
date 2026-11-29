import React, { useState, useEffect } from 'react';
import { 
  Play, 
  Pause, 
  Camera, 
  ShoppingBag, 
  ShoppingCart,
  Boxes,
  CalendarDays,
  BarChart3,
  PlusCircle,
  Plus,
  Minus,
  CheckCircle2, 
  Sparkles, 
  Send, 
  Share2, 
  Wifi, 
  Battery, 
  ArrowRight, 
  ShieldCheck,
  ChevronRight,
  Store,
  User,
  Phone,
  PhoneCall,
  Lock,
  Search,
  Check,
  Copy,
  Calendar,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function InteractiveWalkthroughPlayer() {
  const { t } = useLanguage();
  const [activeStep, setActiveStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  const SCENARIOS = [
    {
      id: 0,
      tab: t('walkthrough.scenarios.s1.tab', '1. Quick Trial'),
      title: t('walkthrough.scenarios.s1.title', 'Quick Signup & 7-Day Trial'),
      desc: t('walkthrough.scenarios.s1.desc', 'Instant activation with boutique name and phone number — Telegram verified, no credit card needed.'),
      icon: Sparkles,
      color: 'from-amber-500 to-orange-500'
    },
    {
      id: 1,
      tab: t('walkthrough.scenarios.s2.tab', '2. Camera Intake'),
      title: t('walkthrough.scenarios.s2.title', 'Camera Stock Intake'),
      desc: t('walkthrough.scenarios.s2.desc', 'Snap photo of new arrival ➔ pick sizes (0-3M, 3-6M) ➔ set price (1,200 ETB) ➔ catalog updated.'),
      icon: Camera,
      color: 'from-emerald-500 to-teal-500'
    },
    {
      id: 2,
      tab: t('walkthrough.scenarios.s3.tab', '3. Fast Checkout'),
      title: t('walkthrough.scenarios.s3.title', 'Making a Sale (No Barcode)'),
      desc: t('walkthrough.scenarios.s3.desc', 'Tap item ➔ pick size [1-2Y] ➔ select Telebirr or CBE Birr ➔ generate Telegram/WhatsApp receipt.'),
      icon: ShoppingBag,
      color: 'from-blue-500 to-indigo-500'
    },
    {
      id: 3,
      tab: t('walkthrough.scenarios.s4.tab', '4. Debt Book'),
      title: t('walkthrough.scenarios.s4.title', 'Logging Customer Debt (Idda)'),
      desc: t('walkthrough.scenarios.s4.desc', "Customer pays partial cash ➔ remaining balance auto-logged under customer name 'Abebech K.'."),
      icon: PlusCircle,
      color: 'from-rose-500 to-pink-500'
    },
    {
      id: 4,
      tab: t('walkthrough.scenarios.s5.tab', '5. Renewal'),
      title: t('walkthrough.scenarios.s5.title', 'Instant Subscription Renewal'),
      desc: t('walkthrough.scenarios.s5.desc', 'Select plan (6 Months: 4,000 ETB) ➔ confirm payment ➔ instant active status with offline mode.'),
      icon: ShieldCheck,
      color: 'from-purple-500 to-violet-500'
    }
  ];

  // Auto-play timer
  useEffect(() => {
    if (!isPlaying) return;

    const intervalMs = 60;
    const totalStepMs = 6500;
    const increment = (intervalMs / totalStepMs) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setActiveStep((curr) => (curr + 1) % SCENARIOS.length);
          return 0;
        }
        return prev + increment;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isPlaying, activeStep, SCENARIOS.length]);

  const selectScenario = (index) => {
    setActiveStep(index);
    setProgress(0);
  };

  // Common Authenticated App Header inside Mockup
  const renderAppHeader = (activeTabLabel, cartBadge = 0) => (
    <div className="bg-white/95 backdrop-blur-md border-b border-stone-200 px-3 py-1.5 flex items-center justify-between shrink-0">
      <div className="flex items-center space-x-1.5 min-w-0">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#C06B58] to-[#833F31] text-white flex items-center justify-center shadow-xs shrink-0">
          <Store className="w-4 h-4 text-white" />
        </div>
        <div className="min-w-0">
          <span className="font-black text-stone-900 text-[11px] block truncate leading-tight">
            Sunshine Kids Addis
          </span>
          <span className="text-[9px] text-stone-500 block truncate font-medium">Sara Hailu • Bole Counter</span>
        </div>
      </div>
      <div className="flex items-center space-x-1.5 shrink-0">
        <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-300 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Active: 30d</span>
        </span>
        <div className="relative p-1.5 rounded-lg bg-stone-100 text-stone-700 border border-stone-200">
          <ShoppingBag className="w-3.5 h-3.5" />
          {cartBadge > 0 && (
            <span className="absolute -top-1 -right-1 bg-amber-400 text-stone-900 text-[9px] font-black w-3.5 h-3.5 rounded-full flex items-center justify-center shadow-xs animate-bounce">
              {cartBadge}
            </span>
          )}
        </div>
      </div>
    </div>
  );

  // Common Real Bottom Navigation Bar inside Mockup
  const renderBottomNav = (currentNav = 'sell', cartCount = 0) => (
    <div className="bg-white/95 backdrop-blur-md border-t border-stone-200 px-1 py-1 grid grid-cols-5 text-center text-[9px] font-bold shrink-0">
      <div className={`flex flex-col items-center py-1 rounded-lg ${currentNav === 'sell' ? 'text-[#A45341] font-black' : 'text-stone-400'}`}>
        <div className="relative">
          <ShoppingCart className="w-4 h-4" />
          {cartCount > 0 && (
            <span className="absolute -top-1 -right-2 bg-amber-400 text-stone-900 text-[8px] font-black w-3 h-3 rounded-full flex items-center justify-center">
              {cartCount}
            </span>
          )}
        </div>
        <span className="mt-0.5">Sell</span>
      </div>
      <div className={`flex flex-col items-center py-1 rounded-lg ${currentNav === 'add' ? 'text-[#A45341] font-black' : 'text-stone-400'}`}>
        <PlusCircle className="w-4 h-4" />
        <span className="mt-0.5">Add</span>
      </div>
      <div className={`flex flex-col items-center py-1 rounded-lg ${currentNav === 'stock' ? 'text-[#A45341] font-black' : 'text-stone-400'}`}>
        <Boxes className="w-4 h-4" />
        <span className="mt-0.5">Stock</span>
      </div>
      <div className={`flex flex-col items-center py-1 rounded-lg ${currentNav === 'calendar' ? 'text-[#A45341] font-black' : 'text-stone-400'}`}>
        <CalendarDays className="w-4 h-4" />
        <span className="mt-0.5">Calendar</span>
      </div>
      <div className={`flex flex-col items-center py-1 rounded-lg ${currentNav === 'summary' ? 'text-[#A45341] font-black' : 'text-stone-400'}`}>
        <BarChart3 className="w-4 h-4" />
        <span className="mt-0.5">Summary</span>
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-8">
      {/* Header info */}
      <div className="text-center max-w-3xl mx-auto mb-10">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-boutique-100 text-boutique-800 border border-boutique-200 mb-3 shadow-2xs">
          <Sparkles className="w-3.5 h-3.5 text-boutique-600" />
          {t('walkthrough.badge', 'Interactive Product Simulation')}
        </span>
        <h2 className="text-2xl sm:text-4xl font-black text-stone-900 tracking-tight">
          {t('walkthrough.title', 'See How BoutiquePOS Works in Action')}
        </h2>
        <p className="mt-2 text-sm sm:text-base text-stone-600 font-medium">
          {t('walkthrough.subtitle', 'Tap any scenario below or let the player auto-simulate real boutique operations.')}
        </p>
      </div>

      {/* Scenario Tabs Bar */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-3 mb-8 no-scrollbar">
        {SCENARIOS.map((scenario, idx) => {
          const Icon = scenario.icon;
          const isActive = activeStep === idx;
          return (
            <button
              key={scenario.id}
              onClick={() => selectScenario(idx)}
              className={`flex-1 min-w-[130px] sm:min-w-[170px] relative text-left p-3 rounded-2xl border transition-all duration-300 ${
                isActive
                  ? 'bg-white border-2 border-boutique-600 shadow-md text-stone-900 ring-2 ring-boutique-500/10'
                  : 'bg-white/80 border border-stone-200 text-stone-600 hover:text-stone-900 hover:bg-white shadow-2xs'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className={`p-1.5 rounded-lg text-xs font-bold ${
                  isActive ? 'bg-boutique-100 text-boutique-700' : 'bg-stone-100 text-stone-500'
                }`}>
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-extrabold truncate">{scenario.tab}</span>
              </div>
              <p className="text-[11px] line-clamp-1 font-medium opacity-80">{scenario.title}</p>
              
              {/* Progress bar inside active tab */}
              {isActive && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-stone-100 rounded-b-2xl overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-boutique-500 to-boutique-700 transition-all duration-75"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Showcase Grid: Left Phone Mockup, Right Detailed Explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left / Center: iPhone Mockup Screen */}
        <div className="lg:col-span-6 flex justify-center">
          <div className="relative w-full max-w-[340px] sm:max-w-[365px]">
            {/* iPhone Ambient Glow */}
            <div className="absolute -inset-2 bg-gradient-to-tr from-boutique-200/40 via-stone-200/40 to-amber-100/40 rounded-[52px] blur-xl opacity-75" />

            {/* iPhone Frame (Unified Light Design System) */}
            <div className="relative rounded-[46px] border-[5px] border-stone-300 bg-white p-2.5 shadow-float ring-1 ring-stone-900/10">
              {/* Dynamic Island / Notch */}
              <div className="w-28 h-4 bg-stone-900 rounded-full mx-auto mb-2 flex items-center justify-end px-3">
                <div className="w-2 h-2 rounded-full bg-emerald-500/70" />
              </div>

              {/* Status Bar */}
              <div className="flex items-center justify-between text-[11px] text-stone-500 px-3 pb-2 font-mono font-bold">
                <span>9:41</span>
                <div className="flex items-center gap-1.5 text-stone-600">
                  <Wifi className="w-3 h-3 text-stone-700" />
                  <span>5G</span>
                  <Battery className="w-3.5 h-3.5 text-stone-700" />
                </div>
              </div>

              {/* Real Production iPhone Screen Viewport (Strictly Real Light-Mode UI) */}
              <div className="bg-stone-100 text-stone-900 rounded-[34px] min-h-[540px] sm:min-h-[560px] flex flex-col justify-between overflow-hidden border border-stone-300/80 relative shadow-inner select-none text-left">
                
                {/* STEP 1: Real-time Signup Page (Matches Image 4 exactly) */}
                {activeStep === 0 && (
                  <div className="p-3 min-h-[510px] flex flex-col justify-between animate-fade-in text-left">
                    <div className="space-y-2">
                      {/* Brand Logo & Header */}
                      <div className="text-center pt-1 space-y-1">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#C06B58] to-[#833F31] text-white flex items-center justify-center mx-auto shadow-md">
                          <Store className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h1 className="text-base font-black text-stone-900 tracking-tight leading-none">
                            Boutique<span className="text-[#A45341]">POS</span> Cloud
                          </h1>
                          <p className="text-[9.5px] font-semibold text-stone-500 mt-0.5">
                            Mobile-First Visual Retail POS & Stock ERP
                          </p>
                        </div>
                      </div>

                      {/* Segmented Auth Mode Toggle */}
                      <div className="bg-white p-1 rounded-xl border border-stone-200/90 shadow-2xs flex">
                        <div className="flex-1 py-1.5 rounded-lg text-[10px] font-bold text-center text-stone-500">
                          Sign In to Shop
                        </div>
                        <div className="flex-1 py-1.5 rounded-lg text-[10px] font-extrabold text-center bg-[#A45341] text-white shadow-xs flex items-center justify-center gap-1">
                          <Sparkles className="w-3 h-3 text-amber-300" />
                          <span>Start 7-Day Trial</span>
                        </div>
                      </div>

                      {/* Real-time State: Form filling vs Activated Success */}
                      {progress < 55 ? (
                        <div className="bg-white p-2.5 rounded-2xl border border-stone-200 shadow-2xs space-y-2">
                          <div className="bg-amber-50/90 border border-amber-200/80 rounded-xl p-2 space-y-0.5">
                            <div className="flex items-center gap-1 text-[10.5px] font-extrabold text-amber-900">
                              <Sparkles className="w-3 h-3 text-amber-600 shrink-0" />
                              <span>7-Day Free Trial Included</span>
                            </div>
                            <p className="text-[9px] text-amber-800 leading-tight">
                              Start selling immediately with visual camera capture, Merkato & Shein tracking, credit book, and WhatsApp receipts.
                            </p>
                          </div>

                          <div className="space-y-1.5 text-[10px]">
                            <div>
                              <label className="font-bold text-stone-700 block mb-0.5">Boutique / Shop Name:</label>
                              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-stone-50/80 text-stone-800 font-medium">
                                <ShoppingBag className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                <span className="font-semibold text-stone-900">Little Sunshine Boutique</span>
                              </div>
                            </div>

                            <div>
                              <label className="font-bold text-stone-700 block mb-0.5">Shop Owner Full Name:</label>
                              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-stone-50/80 text-stone-800 font-medium">
                                <User className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                <span>Sara Hailu</span>
                              </div>
                            </div>

                            <div>
                              <label className="font-bold text-stone-700 block mb-0.5">Phone Number:</label>
                              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-stone-50/80 text-stone-800 font-medium">
                                <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                <span className="font-mono text-stone-900 font-bold">0911223344</span>
                              </div>
                            </div>

                            <div>
                              <label className="font-bold text-stone-700 block mb-0.5">Choose 4-Digit Security PIN:</label>
                              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-stone-50/80 text-stone-800 font-medium">
                                <Lock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                                <span className="tracking-widest font-black text-stone-900">••••</span>
                              </div>
                            </div>
                          </div>

                          <div className="pt-0.5">
                            <button
                              type="button"
                              className={`w-full py-2.5 rounded-xl bg-[#A45341] text-white font-extrabold text-[11px] shadow-md shadow-[#A45341]/25 flex items-center justify-center gap-1 transition-transform ${
                                progress > 45 ? 'scale-95 bg-[#833F31]' : ''
                              }`}
                            >
                              <span>Activate Free Trial</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-white p-3 rounded-2xl border border-emerald-300 shadow-sm space-y-3 animate-fade-in text-center my-auto">
                          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                            <CheckCircle2 className="w-7 h-7" />
                          </div>
                          <div>
                            <span className="text-xs font-black text-stone-900 block">
                              🎉 7-Day Free Trial Active!
                            </span>
                            <span className="text-[10px] text-emerald-700 font-bold block mt-0.5">
                              Welcome Sara • Little Sunshine Boutique
                            </span>
                            <p className="text-[9.5px] text-stone-500 mt-1 leading-snug">
                              Store registered. Full offline POS, photo catalog, and debt tracking unlocked for 7 full days.
                            </p>
                          </div>

                          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2 text-[10px] text-emerald-900 font-mono flex items-center justify-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            <span>100% Offline Mode Permitted</span>
                          </div>

                          <div className="w-full py-2 rounded-xl bg-emerald-600 text-white font-extrabold text-[11px] shadow-sm flex items-center justify-center gap-1">
                            <span>Entering Counter POS...</span>
                            <ArrowRight className="w-3 h-3" />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="text-center text-[9px] text-stone-400 pt-1">
                      Already have an account? <span className="text-[#A45341] font-bold">Sign In</span>
                    </div>
                  </div>
                )}

                {/* STEP 2: Real Production AddStockScreen Form */}
                {activeStep === 1 && (
                  <div className="flex-1 flex flex-col justify-between overflow-hidden animate-fade-in text-left">
                    {renderAppHeader('Add Stock', 0)}

                    <div className="p-2.5 space-y-2 overflow-y-auto hide-scrollbar flex-1 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-stone-900 text-xs">Add New Stock</span>
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-lg bg-stone-200 text-stone-700">
                          Step 1 to 5
                        </span>
                      </div>

                      {/* Real Camera Trigger / Upload Box */}
                      <div className="bg-white rounded-2xl p-2.5 border border-stone-200 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-extrabold text-stone-800">
                          <span className="flex items-center gap-1">
                            <Camera className="w-3.5 h-3.5 text-[#A45341]" />
                            <span>1. Item Photo & Visual ID</span>
                          </span>
                          <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                            45 KB (-62%)
                          </span>
                        </div>

                        {/* Real Photo Thumbnail / Viewfinder Container */}
                        <div className="relative h-28 w-full rounded-xl overflow-hidden border-2 border-dashed border-[#E0AEA4] bg-stone-50 flex items-center justify-center">
                          <div className="text-center space-y-1">
                            <div className="w-8 h-8 rounded-full bg-[#C06B58]/10 text-[#C06B58] flex items-center justify-center mx-auto">
                              <Camera className="w-4 h-4" />
                            </div>
                            <span className="text-[9.5px] font-bold text-stone-700 block">Floral Romper 3-pc</span>
                            <span className="text-[8.5px] text-emerald-600 block font-semibold">Auto-compressed & indexed</span>
                          </div>
                          <span className="absolute bottom-1 right-1.5 bg-black/70 text-white text-[8px] font-mono px-1 rounded">
                            45 KB
                          </span>
                        </div>
                      </div>

                      {/* Sourcing: Shein vs Merkato */}
                      <div className="bg-white rounded-2xl p-2.5 border border-stone-200 shadow-2xs space-y-1.5">
                        <span className="font-extrabold text-stone-800 text-[10px] block">2. Sourcing Channel</span>
                        <div className="grid grid-cols-3 gap-1">
                          <div className="py-1 text-center rounded-xl bg-[#A45341] text-white font-bold text-[9px] shadow-xs truncate">
                            ✨ Shein
                          </div>
                          <div className="py-1 text-center rounded-xl bg-stone-100 text-stone-600 font-bold text-[9px] border border-stone-200 truncate">
                            🏢 Merkato
                          </div>
                          <div className="py-1 text-center rounded-xl bg-stone-100 text-stone-600 font-bold text-[9px] border border-stone-200 truncate">
                            📦 Other
                          </div>
                        </div>
                      </div>

                      {/* Real Sizing Grid with Quantity Counters */}
                      <div className="bg-white rounded-2xl p-2.5 border border-stone-200 shadow-2xs space-y-1.5">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-extrabold text-stone-800">3. Age Matrix Stock Run</span>
                          <span className="text-stone-500 font-semibold">Total: <strong>10 pcs</strong></span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-center">
                          <div className="bg-stone-50 border border-stone-200 rounded-xl p-1">
                            <div className="font-extrabold text-stone-900 text-[10px]">0-3M</div>
                            <div className="text-emerald-700 font-bold text-[9px]">4 pcs</div>
                          </div>
                          <div className="bg-[#FDF8F6] border border-[#E0AEA4] rounded-xl p-1">
                            <div className="font-extrabold text-[#A45341] text-[10px]">3-6M</div>
                            <div className="text-[#A45341] font-bold text-[9px]">4 pcs</div>
                          </div>
                          <div className="bg-stone-50 border border-stone-200 rounded-xl p-1">
                            <div className="font-extrabold text-stone-900 text-[10px]">1-2Y</div>
                            <div className="text-emerald-700 font-bold text-[9px]">2 pcs</div>
                          </div>
                        </div>
                      </div>

                      {/* Pricing Fields */}
                      <div className="bg-white rounded-2xl p-2.5 border border-stone-200 shadow-2xs space-y-1.5">
                        <div className="grid grid-cols-2 gap-2 text-[10px]">
                          <div>
                            <span className="text-stone-500 block mb-0.5">Unit Cost:</span>
                            <div className="font-mono font-bold text-stone-800 p-1 rounded-lg bg-stone-50 border border-stone-200">
                              500 ETB
                            </div>
                          </div>
                          <div>
                            <span className="text-stone-500 block mb-0.5">Retail Price:</span>
                            <div className="font-mono font-black text-[#A45341] p-1 rounded-lg bg-[#FDF8F6] border border-[#E0AEA4]">
                              1,200 ETB
                            </div>
                          </div>
                        </div>
                        <div className="p-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[9px] font-bold text-center">
                          Expected Margin: +700 ETB / unit (58%)
                        </div>
                      </div>

                      {/* Save button */}
                      <div className="w-full py-2 rounded-xl bg-[#A45341] text-white font-extrabold text-xs text-center shadow-xs">
                        ✓ Saved to Offline Shelf Catalog
                      </div>
                    </div>

                    {renderBottomNav('add', 0)}
                  </div>
                )}

                {/* STEP 3: Real Production PosScreen & CartDrawer Checkout */}
                {activeStep === 2 && (
                  <div className="flex-1 flex flex-col justify-between overflow-hidden animate-fade-in text-left">
                    {renderAppHeader('Sell', 1)}

                    <div className="p-2.5 space-y-2 overflow-y-auto hide-scrollbar flex-1 text-[11px]">
                      {/* Real Source Pills */}
                      <div className="flex items-center space-x-1 p-1 bg-stone-200/80 rounded-xl text-[9px] font-bold">
                        <div className="flex-1 py-1 rounded-lg bg-white text-stone-900 shadow-xs text-center font-extrabold truncate">
                          All
                        </div>
                        <div className="flex-1 py-1 rounded-lg text-stone-600 text-center truncate">
                          ✨ Shein
                        </div>
                        <div className="flex-1 py-1 rounded-lg text-stone-600 text-center truncate">
                          🏢 Merkato
                        </div>
                        <div className="flex-1 py-1 rounded-lg text-stone-600 text-center truncate">
                          📦 Other
                        </div>
                      </div>

                      {/* Category Pills */}
                      <div className="flex items-center space-x-1 overflow-x-auto hide-scrollbar py-0.5 text-[10px]">
                        <span className="px-2.5 py-1 rounded-full bg-[#A45341] text-white font-extrabold shrink-0 shadow-xs">
                          All Items (5)
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-white text-stone-600 border border-stone-200 font-bold shrink-0">
                          Clothes & Sets
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-white text-stone-600 border border-stone-200 font-bold shrink-0">
                          Shoes
                        </span>
                      </div>

                      {/* Real Product Card from Image 16 */}
                      <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs p-2.5 space-y-2">
                        <div className="flex items-center space-x-2">
                          <div className="w-12 h-12 rounded-xl bg-[#FDF8F6] border border-stone-200 flex items-center justify-center text-lg shrink-0">
                            👗
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-500 text-white uppercase">
                              SHEIN
                            </span>
                            <h3 className="font-bold text-stone-900 text-xs truncate mt-0.5">
                              Floral Ruffle 3-pc Set
                            </h3>
                            <div className="text-xs font-black text-[#A45341]">
                              1,200 ETB
                            </div>
                          </div>
                        </div>

                        {/* Size Chips with Live Tap Animation */}
                        <div className="pt-1 border-t border-stone-100">
                          <span className="text-[9.5px] font-bold text-stone-500 block mb-1">Tap Size to Sell:</span>
                          <div className="flex gap-1.5">
                            <div className="px-2 py-1 rounded-lg text-[10px] font-bold bg-stone-50 text-stone-700 border border-stone-200">
                              0-3M
                            </div>
                            <div className="px-2 py-1 rounded-lg text-[10px] font-bold bg-stone-50 text-stone-700 border border-stone-200">
                              3-6M
                            </div>
                            {/* Active tapped size with bounce */}
                            <div className="px-2 py-1 rounded-lg text-[10px] font-black bg-[#A45341] text-white shadow-xs ring-2 ring-amber-400 relative">
                              <span>1-2Y</span>
                              <span className="absolute -top-2.5 -right-1 bg-amber-400 text-stone-900 text-[8px] font-black px-1 rounded-full animate-bounce">
                                +1
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Real Slide-up Checkout Drawer Preview */}
                      <div className="bg-white rounded-2xl border border-stone-300 p-2.5 shadow-md space-y-2">
                        <div className="flex items-baseline justify-between border-b border-stone-100 pb-1.5">
                          <span className="text-xs font-extrabold text-stone-900">Total Due: 1,200 ETB</span>
                          <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                            +450 ETB profit
                          </span>
                        </div>

                        {/* Real Payment Channels */}
                        <div className="grid grid-cols-3 gap-1 text-[9px] font-extrabold">
                          <div className="p-1.5 rounded-lg bg-emerald-600 text-white text-center">
                            💵 Cash
                          </div>
                          <div className="p-1.5 rounded-lg bg-sky-600 text-white text-center ring-2 ring-sky-300">
                            📱 Telebirr
                          </div>
                          <div className="p-1.5 rounded-lg bg-purple-700 text-white text-center">
                            🏦 CBE Birr
                          </div>
                        </div>

                        {/* Text Receipt Sharing */}
                        <div className="flex gap-1.5 pt-0.5">
                          <div className="flex-1 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 font-bold text-[9px] text-center flex items-center justify-center gap-1">
                            <Send className="w-2.5 h-2.5" /> Telegram Slip
                          </div>
                          <div className="flex-1 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[9px] text-center flex items-center justify-center gap-1">
                            <Share2 className="w-2.5 h-2.5" /> WhatsApp
                          </div>
                        </div>
                      </div>
                    </div>

                    {renderBottomNav('sell', 1)}
                  </div>
                )}

                {/* STEP 4: Real Production DebtBookView Ledger */}
                {activeStep === 3 && (
                  <div className="flex-1 flex flex-col justify-between overflow-hidden animate-fade-in text-left">
                    {renderAppHeader('Debt Book', 0)}

                    <div className="p-2.5 space-y-2 overflow-y-auto hide-scrollbar flex-1 text-[11px]">
                      {/* Debt KPI Card */}
                      <div className="bg-gradient-to-br from-amber-900 to-amber-950 text-white rounded-2xl p-2.5 space-y-2 shadow-xs">
                        <div className="flex items-center justify-between text-[10px] text-amber-200 font-bold">
                          <span className="flex items-center gap-1">
                            <PlusCircle className="w-3 h-3 text-amber-300" />
                            <span>Customer Debt Book ("Idda")</span>
                          </span>
                          <span className="bg-amber-800/80 px-1.5 py-0.5 rounded text-[9px]">1 Active</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[10px]">
                          <div className="p-1.5 rounded-xl bg-white/10">
                            <span className="text-[8.5px] text-amber-200 block uppercase">Outstanding:</span>
                            <span className="font-black text-amber-300 text-xs">1,500 ETB</span>
                          </div>
                          <div className="p-1.5 rounded-xl bg-white/10">
                            <span className="text-[8.5px] text-amber-200 block uppercase">Collected:</span>
                            <span className="font-black text-emerald-400 text-xs">1,000 ETB</span>
                          </div>
                        </div>
                      </div>

                      {/* Filter Segmented Control */}
                      <div className="flex items-center space-x-1 p-1 bg-stone-200/80 rounded-xl text-[10px] font-bold">
                        <div className="flex-1 py-1 rounded-lg bg-amber-600 text-white shadow-xs text-center font-extrabold">
                          Active (1)
                        </div>
                        <div className="flex-1 py-1 rounded-lg text-stone-600 text-center">
                          Settled (8)
                        </div>
                        <div className="flex-1 py-1 rounded-lg text-stone-600 text-center">
                          All
                        </div>
                      </div>

                      {/* Debtor Customer Card */}
                      <div className="bg-white rounded-2xl border border-amber-300 p-2.5 space-y-2 shadow-2xs">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-extrabold text-stone-900 text-xs">Abebech K. (አበበች)</span>
                              <span className="text-[8.5px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-200">
                                Active Idda
                              </span>
                            </div>
                            <div className="flex items-center gap-1 text-[10px] text-[#A45341] font-semibold mt-0.5">
                              <PhoneCall className="w-3 h-3 text-[#A45341]" />
                              <span>0922 45 67 89</span>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-[8px] text-stone-500 font-bold uppercase block">Balance Due:</span>
                            <span className="font-black text-amber-950 text-xs">1,500 ETB</span>
                          </div>
                        </div>

                        {/* Transaction Breakdown */}
                        <div className="p-1.5 rounded-xl bg-stone-50 border border-stone-200 text-[9px] text-stone-700 space-y-0.5">
                          <div className="flex justify-between">
                            <span>1× Winter Puffer Jacket (3-4Y):</span>
                            <span className="font-bold">2,500 ETB</span>
                          </div>
                          <div className="flex justify-between text-emerald-700">
                            <span>Paid in Cash:</span>
                            <span>-1,000 ETB</span>
                          </div>
                          <div className="flex justify-between font-bold text-amber-900 border-t border-stone-200 pt-0.5">
                            <span>Remaining Idda Balance:</span>
                            <span>1,500 ETB</span>
                          </div>
                        </div>

                        {/* Record Payment Action Button */}
                        <button
                          type="button"
                          className="w-full py-1.5 rounded-xl bg-amber-600 text-white font-extrabold text-[10px] flex items-center justify-center gap-1 shadow-xs"
                        >
                          <PlusCircle className="w-3 h-3" />
                          <span>Record Payment (አዲስ ክፍያ መዝግብ)</span>
                        </button>
                      </div>
                    </div>

                    {renderBottomNav('stock', 0)}
                  </div>
                )}

                {/* STEP 5: Real Production Subscription Renewal Picker */}
                {activeStep === 4 && (
                  <div className="flex-1 flex flex-col justify-between overflow-hidden animate-fade-in text-left">
                    {renderAppHeader('Renewal', 0)}

                    <div className="p-2.5 space-y-2 overflow-y-auto hide-scrollbar flex-1 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-stone-900 text-xs">Choose Subscription Plan</span>
                        <span className="text-[9px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          Offline License
                        </span>
                      </div>

                      {/* Real Subscription Tiers */}
                      <div className="space-y-1.5">
                        {/* 1 Month */}
                        <div className="p-2 rounded-xl bg-white border border-stone-200 flex items-center justify-between">
                          <div>
                            <div className="font-extrabold text-stone-900 text-[10.5px]">1 Month — 800 Birr</div>
                            <span className="text-[9px] text-stone-500">+30 Days counter access</span>
                          </div>
                          <span className="text-xs font-black text-stone-900">800 ETB</span>
                        </div>

                        {/* 6 Months Selected (RECOMMENDED) */}
                        <div className="p-2 rounded-xl bg-sky-50/90 border-2 border-sky-500 shadow-xs flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-1">
                              <span className="font-black text-sky-950 text-[10.5px]">6 Months — 4,000 Birr</span>
                              <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full bg-amber-400 text-stone-900">
                                RECOMMENDED
                              </span>
                            </div>
                            <span className="text-[9px] text-sky-800 font-semibold">+180 Days access (Save 800 Birr!)</span>
                          </div>
                          <span className="text-xs font-black text-sky-950">4,000 ETB</span>
                        </div>

                        {/* 1 Year */}
                        <div className="p-2 rounded-xl bg-white border border-stone-200 flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-1">
                              <span className="font-extrabold text-stone-900 text-[10.5px]">1 Year — 8,000 Birr</span>
                              <span className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                                BEST VALUE
                              </span>
                            </div>
                            <span className="text-[9px] text-stone-500">+365 Days access (Save 1,600 Birr!)</span>
                          </div>
                          <span className="text-xs font-black text-stone-900">8,000 ETB</span>
                        </div>
                      </div>

                      {/* Payment Instructions Sample Card */}
                      <div className="p-2 rounded-xl bg-sky-50 border border-sky-200 text-[9.5px] text-sky-950 space-y-1">
                        <span className="font-bold block text-sky-900">Telebirr / CBE Payment Instructions:</span>
                        <p className="leading-tight text-stone-600">
                          Transfer <strong>4,000 ETB</strong> via Telebirr or CBE Birr and input the confirmation Transaction ID below.
                        </p>
                      </div>

                      {/* Transaction ID Input & Verified Badge */}
                      <div className="space-y-1 text-[10px]">
                        <span className="font-bold text-stone-700 block">Telebirr Transaction ID:</span>
                        <div className="font-mono font-bold text-sky-900 bg-white p-1.5 rounded-xl border border-sky-300 flex items-center justify-between">
                          <span>TB-DEMO-99482</span>
                          <span className="text-[8.5px] bg-emerald-100 text-emerald-800 px-1 rounded font-sans font-bold">
                            Verified
                          </span>
                        </div>
                      </div>

                      {/* Local Offline License Active */}
                      <div className="w-full py-2 rounded-xl bg-emerald-600 text-white font-extrabold text-[10px] text-center flex items-center justify-center gap-1 shadow-xs">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>✓ Local License Active: 100% Offline Mode Permitted</span>
                      </div>
                    </div>

                    {renderBottomNav('sell', 0)}
                  </div>
                )}

                {/* iPhone Home Bar Indicator */}
                <div className="w-32 h-1 bg-slate-400/80 rounded-full mx-auto my-1.5 shrink-0" />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Scenario Details, Explanations, & Playback Controls */}
        <div className="lg:col-span-6 space-y-6 text-left">
          {/* Progress / Step indicator */}
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-white text-stone-800 border border-stone-200 shadow-2xs">
              {t('walkthrough.stepOf', 'Step')} {activeStep + 1} {t('walkthrough.of', 'of')} 5
            </span>
            <div className="flex-1 h-2 bg-stone-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-boutique-500 to-boutique-700 transition-all duration-300"
                style={{ width: `${((activeStep + 1) / 5) * 100}%` }}
              />
            </div>
          </div>

          {/* Current Scenario Card */}
          <div className="bg-white border border-stone-200 shadow-soft rounded-3xl p-6 sm:p-8 space-y-4 text-stone-900">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-boutique-500 to-boutique-700 text-white flex items-center justify-center shadow-md">
                {React.createElement(SCENARIOS[activeStep].icon, { className: 'w-6 h-6' })}
              </div>
              <div>
                <span className="text-xs uppercase font-extrabold text-boutique-600 tracking-wider">
                  Scenario {activeStep + 1}
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-stone-900">
                  {SCENARIOS[activeStep].title}
                </h3>
              </div>
            </div>

            <p className="text-stone-600 text-sm sm:text-base leading-relaxed font-medium">
              {SCENARIOS[activeStep].desc}
            </p>

            {/* Quick feature bullet highlights for active scenario */}
            <div className="space-y-2 pt-2 border-t border-stone-100">
              {activeStep === 0 && (
                <>
                  <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Instant boutique account & 4-digit PIN setup</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>7 full days of zero-obligation trial access on any device</span>
                  </div>
                </>
              )}
              {activeStep === 1 && (
                <>
                  <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Auto-compress photos down to ~45 KB so your phone never slows down</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Dedicated children age matrix (0-3M, 1-2Y, 3-4Y) and shoe sizes (20-36)</span>
                  </div>
                </>
              )}
              {activeStep === 2 && (
                <>
                  <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Fast touch-and-sell checkout — perfect for busy store hours</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Plain-text receipts instantly shareable via Telegram and WhatsApp</span>
                  </div>
                </>
              )}
              {activeStep === 3 && (
                <>
                  <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Automatic debt tracking: partial payments deducted accurately</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>No more lost paper notebooks; customer balances saved securely</span>
                  </div>
                </>
              )}
              {activeStep === 4 && (
                <>
                  <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>Instant automatic Telebirr and CBE Birr transaction verification</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>100% offline selling rights stored safely in encrypted local license</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-stone-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>24/7 priority support for 6-Month, 1-Year, and 2-Year packages</span>
                  </div>
                </>
              )}
            </div>

            {/* Playback Controls & Navigation Buttons */}
            <div className="flex items-center justify-between pt-4 border-t border-stone-100">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold border border-stone-200 active-press transition"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4 text-amber-600" />
                    <span>{t('walkthrough.paused', 'Pause Simulation')}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 text-emerald-600" />
                    <span>{t('walkthrough.autoPlay', 'Auto-Play Walkthrough')}</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => selectScenario((activeStep - 1 + SCENARIOS.length) % SCENARIOS.length)}
                  className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold border border-stone-200 active-press transition"
                  title="Previous Step"
                >
                  Prev
                </button>
                <button
                  onClick={() => selectScenario((activeStep + 1) % SCENARIOS.length)}
                  className="px-4 py-2 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white text-xs font-black transition flex items-center gap-1 shadow-md shadow-boutique-600/25 active-press"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
