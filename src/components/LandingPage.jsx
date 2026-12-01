import React, { useState, useEffect } from 'react';
import { 
  Store, 
  Sparkles, 
  Camera, 
  Layers, 
  BookOpen, 
  TrendingUp, 
  WifiOff, 
  CheckCircle2, 
  ShieldCheck, 
  ArrowRight, 
  ChevronRight, 
  Play, 
  Send, 
  PhoneCall, 
  ExternalLink, 
  Check, 
  X,
  Zap,
  Globe,
  Tag,
  AlertTriangle,
  MessageSquare,
  Lock,
  RefreshCw,
  FileText,
  Shield,
  Download,
  Smartphone,
  Laptop
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { playTapSound } from '../utils/sound';
import { RELEASE_CONFIG } from '../config/downloads';
import InteractiveWalkthroughPlayer from './InteractiveWalkthroughPlayer';
import AuthScreen from './AuthScreen';
import FloatingBoutiqueBackground from './FloatingBoutiqueBackground';
import LegalModal from './LegalModal';
import DownloadGuideModal from './DownloadGuideModal';

export default function LandingPage({ onEnterApp }) {
  const { lang, setLang, t } = useLanguage();
  const [authModalMode, setAuthModalMode] = useState(null); // 'login' | 'register' | null
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState('privacy'); // 'privacy' | 'terms'
  const [downloadGuidePlatform, setDownloadGuidePlatform] = useState(null); // 'android' | 'windows' | null

  const triggerSoftwareDownload = (platform) => {
    playTapSound();
    const target = platform === 'android' ? RELEASE_CONFIG.android : RELEASE_CONFIG.windows;
    if (target.isConfigured && target.url) {
      try {
        const a = document.createElement('a');
        a.href = target.url;
        a.download = target.filename;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();
      } catch {}
    }
    setDownloadGuidePlatform(platform);
  };

  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash === '#privacy' || hash === '#privacypolicy') {
        setLegalModalTab('privacy');
        setLegalModalOpen(true);
      } else if (hash === '#terms' || hash === '#termsandconditions') {
        setLegalModalTab('terms');
        setLegalModalOpen(true);
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const openAuth = (mode) => {
    setAuthModalMode(mode);
  };

  const closeAuth = () => {
    setAuthModalMode(null);
  };

  const features = [
    {
      id: 'camera',
      icon: Camera,
      badge: 'Zero Barcode',
      title: t('features.camera.title', 'Instant Camera Intake'),
      subtitle: t('features.camera.subtitle', 'ፎቶ አንስቶ መመዝገብ'),
      desc: t('features.camera.desc', "Snap stock on arrival; assign prices and variants in seconds directly from your phone's camera without barcodes."),
      gradient: 'from-boutique-100 to-boutique-50',
      border: 'hover:border-boutique-400',
      iconColor: 'text-[#A45341]',
      iconBg: 'bg-boutique-100'
    },
    {
      id: 'sizing',
      icon: Layers,
      badge: 'Ages 0-14 & Shoes',
      title: t('features.sizing.title', 'Child Matrix Sizing'),
      subtitle: t('features.sizing.subtitle', 'የልጆች ልብስ በዕድሜና በቁጥር'),
      desc: t('features.sizing.desc', 'Pre-structured age ranges (0-3M, 1-2Y, 3-4Y) and shoe sizes (20 to 36) for seamless retail inventory tracking.'),
      gradient: 'from-sky-100 to-blue-50',
      border: 'hover:border-sky-300',
      iconColor: 'text-sky-700',
      iconBg: 'bg-sky-100'
    },
    {
      id: 'sourcing',
      icon: Tag,
      badge: 'Sourcing Analytics',
      title: t('features.sourcing.title', 'Merkato & Shein Split Sourcing'),
      subtitle: t('features.sourcing.subtitle', 'የዕቃ ምንጭ መለያየት'),
      desc: t('features.sourcing.desc', 'Tag incoming stock as "Shein / Import" or "Merkato / Local Wholesale" to analyze which supplier brings the highest profit margin.'),
      gradient: 'from-purple-100 to-purple-50',
      border: 'hover:border-purple-300',
      iconColor: 'text-purple-700',
      iconBg: 'bg-purple-100'
    },
    {
      id: 'lowStock',
      icon: AlertTriangle,
      badge: 'Auto Buying List',
      title: t('features.lowStock.title', 'Low Stock & Re-Order Radar'),
      subtitle: t('features.lowStock.subtitle', 'የቀሪ ክምችት ማስጠንቀቂያ'),
      desc: t('features.lowStock.desc', 'Automatic visual alerts when a specific size (e.g. shoe size 28 or 6-12M baby romper) falls below 2 items, auto-generating a wholesale buying checklist.'),
      gradient: 'from-amber-100 to-amber-50',
      border: 'hover:border-amber-300',
      iconColor: 'text-amber-800',
      iconBg: 'bg-amber-100'
    },
    {
      id: 'debt',
      icon: BookOpen,
      badge: 'Telegram Receipts',
      title: t('features.debt.title', 'Digital Debt Book'),
      subtitle: t('features.debt.subtitle', 'የብድርና እዳ መመዝገቢያ'),
      desc: t('features.debt.desc', 'Track customer credit balances, partial cash repayments, and send professional digital receipts in one tap.'),
      gradient: 'from-orange-100 to-amber-50',
      border: 'hover:border-orange-300',
      iconColor: 'text-orange-800',
      iconBg: 'bg-orange-100'
    },
    {
      id: 'receipts',
      icon: MessageSquare,
      badge: 'Zero Paper Slips',
      title: t('features.receipts.title', '1-Tap Social Receipts'),
      subtitle: t('features.receipts.subtitle', 'ዲጂታል ደረሰኝ መላኪያ'),
      desc: t('features.receipts.desc', "Text-only, zero-paper receipt generation sent straight to customers' social channels with your store contact and order breakdown."),
      gradient: 'from-emerald-100 to-teal-50',
      border: 'hover:border-emerald-300',
      iconColor: 'text-emerald-700',
      iconBg: 'bg-emerald-100'
    },
    {
      id: 'profit',
      icon: TrendingUp,
      badge: 'Hamali & Rent Deducted',
      title: t('features.profit.title', 'Daily Pocket Profit'),
      subtitle: t('features.profit.subtitle', 'የዕለት ትርፍና ወጪ ቁጥጥር'),
      desc: t('features.profit.desc', 'Automatic deduction of product cost, hamali freight, packaging, and shop rent to display your true net take-home profit.'),
      gradient: 'from-teal-100 to-emerald-50',
      border: 'hover:border-teal-300',
      iconColor: 'text-teal-700',
      iconBg: 'bg-teal-100'
    },
    {
      id: 'quickLock',
      icon: Lock,
      badge: 'Staff & Cashier Safe',
      title: t('features.quickLock.title', '4-Digit Quick-Lock Privacy PIN'),
      subtitle: t('features.quickLock.subtitle', 'የግል ኮድ መቆለፊያ'),
      desc: t('features.quickLock.desc', 'Cashier and staff privacy lock: Keeps your net profit numbers, supplier buy costs, and debt books locked behind an iOS-style passcode.'),
      gradient: 'from-rose-100 to-pink-50',
      border: 'hover:border-rose-300',
      iconColor: 'text-rose-700',
      iconBg: 'bg-rose-100'
    },
    {
      id: 'offline',
      icon: WifiOff,
      badge: 'IndexedDB Offline',
      title: t('features.offline.title', 'True Offline Engine'),
      subtitle: t('features.offline.subtitle', 'ያለ ኢንተርኔት የሚሰራ'),
      desc: t('features.offline.desc', 'Keeps scanning, selling, and calculating profit during network cuts; securely auto-syncs when reconnected.'),
      gradient: 'from-stone-200 to-stone-100',
      border: 'hover:border-stone-400',
      iconColor: 'text-stone-800',
      iconBg: 'bg-stone-100'
    },
    {
      id: 'cloudMirror',
      icon: RefreshCw,
      badge: 'Zero Data Loss',
      title: t('features.cloudMirror.title', 'Cloud-to-Offline Mirroring'),
      subtitle: t('features.cloudMirror.subtitle', 'ከመስመር ውጭ ወደ ክላውድ ማመሳሰል'),
      desc: t('features.cloudMirror.desc', 'Zero downtime if Ethio Telecom or Wi-Fi drops. Transactions save locally into IndexedDB and push to Supabase the moment connectivity returns.'),
      gradient: 'from-blue-100 to-sky-50',
      border: 'hover:border-blue-300',
      iconColor: 'text-blue-700',
      iconBg: 'bg-blue-100'
    }
  ];

  const pricingPlans = [
    {
      id: 'p1',
      name: t('pricing.plans.p1.name', '1 Month'),
      price: t('pricing.plans.p1.price', '500'),
      period: t('pricing.plans.p1.period', 'Monthly'),
      desc: t('pricing.plans.p1.desc', 'Starter monthly retail license for growing boutiques.'),
      note: t('pricing.plans.p1.note', '500 ETB/mo • Flexible monthly billing.'),
      features: t('pricing.plans.p1.features') || [
        'True Offline Selling',
        'Camera Photo Catalog',
        'Customer Debt Tracker',
        '500 ETB / Month Rate',
        'Standard Telegram Support'
      ],
      badge: t('pricing.plans.p1.badge', '500 ETB/mo'),
      popular: false
    },
    {
      id: 'p2',
      name: t('pricing.plans.p2.name', '3 Months'),
      price: t('pricing.plans.p2.price', '1,200'),
      period: t('pricing.plans.p2.period', 'Quarterly'),
      desc: t('pricing.plans.p2.desc', 'Save 300 Birr (400 ETB/mo effective) with quarterly convenience.'),
      features: t('pricing.plans.p2.features') || [
        'True Offline Selling',
        'Camera Photo Catalog',
        'Customer Debt Tracker',
        'Standard Telegram Support',
        'Save 300 Birr (400 ETB/mo)'
      ],
      badge: t('pricing.plans.p2.badge', '400 ETB/mo • Save 300 ETB!'),
      popular: false
    },
    {
      id: 'p3',
      name: t('pricing.plans.p3.name', '6 Months'),
      price: t('pricing.plans.p3.price', '2,100'),
      period: t('pricing.plans.p3.period', 'Half-Year'),
      desc: t('pricing.plans.p3.desc', 'Most popular choice — just 350 ETB/month for active retail stores.'),
      features: t('pricing.plans.p3.features') || [
        'True Offline Selling',
        'Camera Photo Catalog',
        'Customer Debt Tracker',
        '24/7 Priority VIP Telegram Support',
        'One-Tap Local Device Backup File (.bpos)',
        'Save 900 Birr (350 ETB/mo)'
      ],
      badge: t('pricing.plans.p3.badge', '350 ETB/mo • Save 900 ETB!'),
      popular: true,
      popularLabel: t('pricing.popular', 'RECOMMENDED')
    },
    {
      id: 'p4',
      name: t('pricing.plans.p4.name', '1 Year'),
      price: t('pricing.plans.p4.price', '3,600'),
      period: t('pricing.plans.p4.period', 'Annual'),
      desc: t('pricing.plans.p4.desc', 'Best value at 300 ETB/month for established boutique businesses.'),
      features: t('pricing.plans.p4.features') || [
        'True Offline Selling',
        'Camera Photo Catalog',
        'Customer Debt Tracker',
        '24/7 Priority VIP Telegram Support',
        'Automated Daily Local Device Snapshot Export',
        'Free Extra Staff/Cashier Account',
        'Save 2,400 Birr (300 ETB/mo)'
      ],
      badge: t('pricing.plans.p4.badge', '300 ETB/mo • Save 2,400 ETB!'),
      popular: false,
      valueBadge: t('pricing.bestValue', 'BEST VALUE')
    },
    {
      id: 'p5',
      name: t('pricing.plans.p5.name', '2 Years'),
      price: t('pricing.plans.p5.price', '6,000'),
      period: t('pricing.plans.p5.period', '2 Years'),
      desc: t('pricing.plans.p5.desc', 'Ultimate VIP value at just 250 ETB/month with 6,000 Birr savings.'),
      features: t('pricing.plans.p5.features') || [
        'True Offline Selling',
        'Camera Photo Catalog',
        'Customer Debt Tracker',
        '24/7 Dedicated VIP Phone & Telegram Support',
        'Bluetooth & Desktop Thermal Printer Support',
        'Instant Multi-Cashier Local Register & Custom Receipt Branding',
        'Unlimited Store Devices & Multi-Cashier',
        'Free Custom Boutique Receipt Branding',
        'Save 6,000 Birr (250 ETB/mo)'
      ],
      badge: t('pricing.plans.p5.badge', '250 ETB/mo • Save 6,000 ETB!'),
      popular: false
    }
  ];

  return (
    <div className="min-h-screen bg-stone-100/70 text-stone-900 selection:bg-boutique-200 selection:text-boutique-900 font-sans relative overflow-x-hidden">
      
      {/* Floating Boutique Motion Graphics (Confined to empty side margins) */}
      <FloatingBoutiqueBackground />
      
      {/* 1. STICKY NAVBAR (Matches Live App Topbar) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Brand Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-boutique-500 to-boutique-700 text-white flex items-center justify-center shadow-md shrink-0">
              <Store className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-base sm:text-lg font-black tracking-tight text-stone-900">
                Boutique<span className="text-boutique-600">POS</span>
              </span>
              <span className="hidden sm:inline-block ml-1.5 px-2 py-0.5 rounded text-[10px] font-extrabold bg-boutique-100 text-boutique-800 border border-boutique-200">
                Cloud
              </span>
            </div>
          </div>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-stone-600">
            <button onClick={() => scrollToSection('features')} className="hover:text-boutique-600 transition">
              {t('nav.features', 'Features')}
            </button>
            <button onClick={() => scrollToSection('walkthrough')} className="hover:text-boutique-600 transition">
              {t('nav.walkthrough', 'How It Works')}
            </button>
            <button onClick={() => scrollToSection('pricing')} className="hover:text-boutique-600 transition">
              {t('nav.pricing', 'Pricing')}
            </button>
            <a 
              href="https://t.me/BoutiqueposET" 
              target="_blank" 
              rel="noopener noreferrer"
              className="hover:text-boutique-600 transition flex items-center gap-1"
            >
              <span>{lang === 'am' ? 'ቻናል' : 'Channel'}</span>
              <ExternalLink className="w-3 h-3 text-stone-400" />
            </a>
            <a 
              href="https://t.me/Boutiquepos_et" 
              target="_blank" 
              rel="noopener noreferrer"
              className="hover:text-boutique-600 transition flex items-center gap-1"
            >
              <span>{t('nav.support', 'Support')}</span>
              <ExternalLink className="w-3 h-3 text-stone-400" />
            </a>
          </nav>

          {/* Right Action Group: Language Toggle + CTA Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Bilingual Switcher Pill */}
            <div className="bg-stone-100 border border-stone-200 p-1 rounded-full flex items-center text-xs font-bold shadow-2xs">
              <button
                type="button"
                onClick={() => setLang('am')}
                className={`px-2.5 py-1 rounded-full transition-all ${
                  lang === 'am'
                    ? 'bg-boutique-600 text-white shadow-xs font-extrabold'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
                title="አማርኛ"
              >
                አማርኛ
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 rounded-full transition-all ${
                  lang === 'en'
                    ? 'bg-boutique-600 text-white shadow-xs font-extrabold'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
                title="English"
              >
                EN
              </button>
            </div>

            {/* Software Download Hub Trigger */}
            <button
              onClick={() => {
                playTapSound();
                scrollToSection('download-hub');
              }}
              className="px-3.5 sm:px-4 py-2 rounded-xl text-xs font-extrabold bg-boutique-600 hover:bg-boutique-700 text-white shadow-md shadow-boutique-600/25 active-press transition flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-amber-200" />
              <span>{t('nav.freeTrial', 'Download App')}</span>
            </button>
          </div>

        </div>
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative overflow-hidden pt-12 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-boutique-100/40 via-stone-100/50 to-transparent">
        <div className="max-w-4xl mx-auto text-center space-y-6 relative">
          
          {/* Top Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-boutique-100 border border-boutique-300 text-boutique-800 text-xs font-extrabold shadow-2xs">
            <Zap className="w-3.5 h-3.5 text-boutique-600" />
            <span>{t('hero.badge', "Mobile-First Visual POS for Children's Boutiques")}</span>
          </div>

          {/* Main Title */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-stone-900 tracking-tight leading-[1.15]">
            {t('hero.header', "The All-in-One Cloud & Offline POS for Children's Boutiques")}
          </h1>

          {/* Subheading */}
          <p className="text-base sm:text-lg text-stone-600 max-w-2xl mx-auto leading-relaxed font-medium">
            {t('hero.subhead', "Manage sizes, instant camera stock entry, customer debt records, and daily net profits directly from your phone — no barcode scanner needed.")}
          </p>

          {/* SOFTWARE DOWNLOAD HUB (Android APK + Windows EXE) */}
          <div id="download-hub" className="pt-4 max-w-3xl mx-auto space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Primary Button 1: Android APK */}
              <button
                type="button"
                onClick={() => triggerSoftwareDownload('android')}
                className="group p-4 sm:p-5 rounded-3xl bg-boutique-600 hover:bg-boutique-700 text-white shadow-lg shadow-boutique-600/30 active-press transition text-left flex items-center justify-between gap-3 border border-boutique-500"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                    <Smartphone className="w-6 h-6 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-black text-sm sm:text-base leading-snug flex items-center gap-1.5">
                      <span>📱 {t('hero.downloadAndroidTitle', 'Download for Android (.apk)')}</span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-boutique-100 font-semibold mt-0.5 leading-snug">
                      {t('hero.downloadAndroidSub', 'For Android Phones • Direct Install • Works 100% Offline')}
                    </p>
                  </div>
                </div>
                <Download className="w-5 h-5 text-amber-200 shrink-0 group-hover:translate-y-0.5 transition-transform" />
              </button>

              {/* Primary Button 2: Windows PC EXE */}
              <button
                type="button"
                onClick={() => triggerSoftwareDownload('windows')}
                className="group p-4 sm:p-5 rounded-3xl bg-stone-900 hover:bg-stone-800 text-white shadow-lg shadow-stone-900/20 active-press transition text-left flex items-center justify-between gap-3 border border-stone-700"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                    <Laptop className="w-6 h-6 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-black text-sm sm:text-base leading-snug flex items-center gap-1.5">
                      <span>💻 {t('hero.downloadWindowsTitle', 'Download for Windows PC (.exe)')}</span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-stone-300 font-semibold mt-0.5 leading-snug">
                      {t('hero.downloadWindowsSub', 'For Windows 10/11 Laptops & Counter PCs • Lightweight Installer')}
                    </p>
                  </div>
                </div>
                <Download className="w-5 h-5 text-amber-300 shrink-0 group-hover:translate-y-0.5 transition-transform" />
              </button>
            </div>

            {/* Secondary Action: Interactive Walkthrough */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => scrollToSection('walkthrough')}
                className="px-6 py-3 rounded-2xl bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 font-bold text-xs sm:text-sm active-press transition flex items-center justify-center gap-2 shadow-2xs"
              >
                <Play className="w-4 h-4 text-boutique-600 fill-boutique-600" />
                <span>{t('hero.ctaSecondary', 'Watch How It Works')}</span>
              </button>
            </div>
          </div>

          {/* Trust Highlights */}
          <div className="pt-6 flex flex-wrap items-center justify-center gap-4 sm:gap-8 text-xs text-stone-600 font-bold">
            <div className="flex items-center gap-1.5 bg-white/80 px-3 py-1.5 rounded-xl border border-stone-200/80 shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{t('hero.bulletOffline', '100% True Offline Engine')}</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/80 px-3 py-1.5 rounded-xl border border-stone-200/80 shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{t('hero.bulletVisual', 'Visual Camera Photo Catalog')}</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/80 px-3 py-1.5 rounded-xl border border-stone-200/80 shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{t('hero.bulletReceipts', 'Direct Telegram & WhatsApp Slips')}</span>
            </div>
          </div>

          <p className="text-[11px] text-stone-500 italic font-medium">
            {t('hero.noCard', 'No credit card required. Works on any smartphone.')}
          </p>

        </div>
      </section>

      {/* 3. FEATURE MATRIX CARDS */}
      <section id="features" className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-stone-200/80 bg-stone-50/50">
        <div className="max-w-7xl mx-auto">
          
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-boutique-100 text-boutique-800 border border-boutique-200 mb-3 shadow-2xs">
              <Store className="w-3.5 h-3.5 text-boutique-600" />
              {t('features.badge', 'Built Specifically for Ethiopian Boutiques')}
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-stone-900 tracking-tight">
              {t('features.title', 'Everything Your Boutique Needs in Your Pocket')}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-stone-600 font-medium">
              {t('features.subtitle', 'Designed from the ground up for Merkato, Bole, and neighborhood kids clothing and shoe shops.')}
            </p>
          </div>

          {/* 10 Feature Cards Grid (5 Original + 5 Extended Boutique Power Features) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 sm:gap-5">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.id}
                  className={`relative p-5 sm:p-6 rounded-3xl bg-white border border-stone-200 shadow-2xs transition-all duration-300 ${feat.border} group hover:-translate-y-1 hover:shadow-soft overflow-hidden flex flex-col justify-between`}
                >
                  <div className="relative space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div className={`p-2.5 rounded-2xl ${feat.iconBg} ${feat.iconColor} shadow-2xs`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 border border-stone-200 font-mono">
                        {feat.badge}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-black text-stone-900 group-hover:text-boutique-700 transition leading-snug">
                        {feat.title}
                      </h3>
                      <div className="text-xs font-bold text-boutique-600 mt-0.5">
                        {feat.subtitle}
                      </div>
                    </div>

                    <p className="text-xs text-stone-600 leading-relaxed font-medium">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

        </div>
      </section>

      {/* 4. INTERACTIVE WALKTHROUGH MODULE */}
      <section id="walkthrough" className="py-16 sm:py-24 border-t border-stone-200/80 bg-stone-100/50">
        <InteractiveWalkthroughPlayer />
      </section>

      {/* 5. TRANSPARENT TIERED PRICING */}
      <section id="pricing" className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-stone-200/80 bg-stone-50/50">
        <div className="max-w-7xl mx-auto">
          
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-boutique-100 text-boutique-800 border border-boutique-200 mb-3 shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-boutique-600" />
              {t('pricing.badge', 'Transparent & Affordable')}
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-stone-900 tracking-tight">
              {t('pricing.title', 'Simple Subscription Plans for Every Boutique')}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-stone-600 font-medium">
              {t('pricing.subtitle', 'Pay locally via Telebirr or CBE Birr. Every plan includes offline selling, multi-device backup, and free support.')}
            </p>
          </div>

          {/* Pricing Grid (5 tiers) */}
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
            {pricingPlans.map((plan) => (
              <div
                key={plan.id}
                className={`relative rounded-3xl p-5 flex flex-col justify-between transition-all duration-300 ${
                  plan.popular
                    ? 'bg-white border-2 border-boutique-600 shadow-float sm:-translate-y-2 ring-2 ring-boutique-500/10'
                    : 'bg-white border border-stone-200 shadow-2xs hover:shadow-soft hover:border-stone-300'
                }`}
              >
                {/* Popular or Savings Badge */}
                {plan.popular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-boutique-600 text-white font-black text-[10px] tracking-wide uppercase shadow-md">
                    {plan.popularLabel}
                  </div>
                )}
                {plan.valueBadge && !plan.popular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-amber-500 text-stone-950 font-black text-[10px] tracking-wide uppercase shadow-md">
                    {plan.valueBadge}
                  </div>
                )}

                <div className="space-y-4 pt-1">
                  <div>
                    <h3 className="text-base font-black text-stone-900">{plan.name}</h3>
                    <p className="text-[11px] text-stone-500 font-medium">{plan.period}</p>
                  </div>

                  {/* Price */}
                  <div>
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-2xl sm:text-3xl font-black text-stone-900">{plan.price}</span>
                      {plan.regularPrice && (
                        <span className="text-xs text-stone-400 line-through font-mono">
                          {plan.regularPrice}
                        </span>
                      )}
                      <span className="text-xs font-bold text-stone-500">ETB</span>
                    </div>
                    {plan.badge && (
                      <span
                        className={`inline-block mt-1 text-[10px] font-black px-2 py-0.5 rounded-md border ${
                          plan.isWelcomeDeal
                            ? 'text-amber-950 bg-amber-100 border-amber-300'
                            : 'text-emerald-800 bg-emerald-50 border-emerald-200'
                        }`}
                      >
                        {plan.badge}
                      </span>
                    )}
                    {plan.note && (
                      <p className="text-[10px] text-boutique-700 font-bold mt-1 leading-tight">
                        💡 {plan.note}
                      </p>
                    )}
                  </div>

                  <p className="text-xs text-stone-600 leading-snug font-medium">
                    {plan.desc}
                  </p>

                  {/* Feature checklist */}
                  <div className="space-y-2 pt-2 border-t border-stone-100 text-[11px] text-stone-600">
                    {(Array.isArray(plan.features) ? plan.features : []).map((feat, fIdx) => {
                      const isSupport247 = feat.includes('24/7');
                      const isBackup = feat.toLowerCase().includes('backup') || feat.includes('ባክአፕ');
                      const isSpecial = isSupport247 || isBackup || feat.includes('VIP') || feat.includes('ቪአይፒ');
                      return (
                        <div key={fIdx} className={`flex items-start gap-1.5 ${isSpecial ? 'text-boutique-800 font-bold' : ''}`}>
                          {isSupport247 ? (
                            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                          ) : (
                            <Check className={`w-3.5 h-3.5 ${isSpecial ? 'text-emerald-600' : 'text-stone-400'} shrink-0 mt-0.5`} />
                          )}
                          <span className="leading-tight">{feat}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Card Action Button */}
                <button
                  onClick={() => {
                    playTapSound();
                    scrollToSection('download-hub');
                  }}
                  className={`mt-6 w-full py-2.5 rounded-xl font-extrabold text-xs transition active-press flex items-center justify-center gap-1.5 ${
                    plan.popular
                      ? 'bg-boutique-600 hover:bg-boutique-700 text-white shadow-md shadow-boutique-600/25'
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200'
                  }`}
                >
                  <span>{t('hero.ctaPrimary', 'Download App & Start Trial')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* 6. WHITE-LABEL / PRIVATE CUSTOMIZATION CTA BANNER */}
          <div className="mt-12 rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-boutique-50 via-white to-amber-50 border border-boutique-200 shadow-soft flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center sm:text-left">
              <span className="text-[10px] font-black uppercase tracking-wider text-boutique-700 px-2.5 py-0.5 rounded-full bg-boutique-100 border border-boutique-200">
                Enterprise & Multi-Branch
              </span>
              <h3 className="text-lg sm:text-xl font-black text-stone-900">
                {t('pricing.customBanner.title', 'Want private / custom boutique deployment?')}
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 max-w-xl font-medium">
                {t('pricing.customBanner.desc', 'Custom logo branding, private cloud database isolation, and dedicated features for multi-branch boutique chains.')}
              </p>
            </div>

            <a
              href="https://t.me/Boutiquepos_et"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 rounded-2xl bg-boutique-600 hover:bg-boutique-700 text-white font-extrabold text-xs shadow-md shadow-boutique-600/30 flex items-center gap-2 flex-shrink-0 transition active-press"
            >
              <Send className="w-4 h-4" />
              <span>{t('pricing.customBanner.button', 'Contact on Telegram (@Boutiquepos_et)')}</span>
            </a>
          </div>

        </div>
      </section>

      {/* 7. FOOTER */}
      <footer className="py-12 border-t border-stone-200 bg-white text-xs text-stone-500 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-boutique-500 to-boutique-700 text-white flex items-center justify-center shadow-xs">
              <Store className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-black text-stone-900">BoutiquePOS Cloud</span>
            <span>—</span>
            <span className="font-medium">{t('footer.madeWith', 'Engineered for Ethiopian Retail Boutiques')}</span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 flex-wrap text-xs">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setLegalModalTab('privacy');
                setLegalModalOpen(true);
              }}
              className="hover:text-boutique-600 transition font-bold underline underline-offset-2"
            >
              {lang === 'am' ? 'የግላዊነት መመሪያ (Privacy Policy)' : 'Privacy Policy'}
            </button>
            <span className="text-stone-300">&bull;</span>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setLegalModalTab('terms');
                setLegalModalOpen(true);
              }}
              className="hover:text-boutique-600 transition font-bold underline underline-offset-2"
            >
              {lang === 'am' ? 'የአጠቃቀም ደንቦች (Terms)' : 'Terms & Conditions'}
            </button>
            <span className="text-stone-300">&bull;</span>
            <a
              href="https://t.me/BoutiqueposET"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-600 hover:text-sky-700 hover:underline flex items-center gap-1 font-extrabold"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t('footer.telegramChannel', 'Channel: @BoutiqueposET')}</span>
            </a>
            <span className="text-stone-300">&bull;</span>
            <a
              href="https://t.me/Boutiquepos_et"
              target="_blank"
              rel="noopener noreferrer"
              className="text-boutique-600 hover:text-boutique-700 hover:underline flex items-center gap-1 font-extrabold"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t('footer.telegramSupport', 'Support: @Boutiquepos_et')}</span>
            </a>
          </div>

        </div>

        <div className="max-w-7xl mx-auto mt-4 text-center sm:text-left text-[11px] text-stone-400 font-medium">
          © {new Date().getFullYear()} BoutiquePOS Cloud. {t('footer.rights', 'All rights reserved.')}
        </div>
      </footer>

      {/* 3-STEP INSTALL GUIDE MODAL (Android APK / Windows EXE) */}
      <DownloadGuideModal
        platform={downloadGuidePlatform}
        isOpen={Boolean(downloadGuidePlatform)}
        onClose={() => setDownloadGuidePlatform(null)}
        onLaunchWebPos={onEnterApp}
      />

      {/* LEGAL MODAL (Privacy Policy & Terms) */}
      <LegalModal
        isOpen={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
        initialTab={legalModalTab}
      />

      {/* AUTH MODAL OVERLAY (Sign In / Free Trial) */}
      {authModalMode && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="relative w-full max-w-md my-8 animate-fade-in">
            {/* Close button at modal top right */}
            <button
              onClick={closeAuth}
              className="absolute top-4 right-4 z-50 p-2 rounded-full bg-white text-stone-600 hover:text-stone-900 border border-stone-200 shadow-md transition"
              title="Close modal"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="rounded-3xl overflow-hidden shadow-2xl">
              <AuthScreen
                initialMode={authModalMode}
                onClose={closeAuth}
              />
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
