import React from 'react';
import { TenantProvider, useTenant } from './context/TenantContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { LanguageProvider } from './context/LanguageContext';
import LandingPage from './components/LandingPage';
import AuthScreen from './components/AuthScreen';
import QuickLockScreen from './components/QuickLockScreen';
import BlockedUserScreen from './components/BlockedUserScreen';
import StealthAdminConsole from './components/StealthAdminConsole';
import TrialBanner from './components/TrialBanner';
import PaywallModal from './components/PaywallModal';
import TelebirrPaymentModal from './components/TelebirrPaymentModal';
import Navbar from './components/Navbar';
import BottomNav from './components/BottomNav';
import PosScreen from './components/PosScreen';
import AddStockScreen from './components/AddStockScreen';
import StockListScreen from './components/StockListScreen';
import DailySummaryScreen from './components/DailySummaryScreen';
import CalendarHistoryScreen from './components/CalendarHistoryScreen';
import CartDrawer from './components/CartDrawer';
import ImagePreviewModal from './components/ImagePreviewModal';
import ReceiptModal from './components/ReceiptModal';
import RepaymentModal from './components/RepaymentModal';
import ReturnExchangeModal from './components/ReturnExchangeModal';
import StockCorrectionModal from './components/StockCorrectionModal';
import RecentTransactionsModal from './components/RecentTransactionsModal';
import ClearancePriceModal from './components/ClearancePriceModal';
import RentSettingsModal from './components/RentSettingsModal';
import ActivationWelcomeModal from './components/ActivationWelcomeModal';
import GlobalAnnouncementBanner from './components/GlobalAnnouncementBanner';
import { isNativeApp, lockMobilePortraitOrientation } from './utils/platformBridge';
import { initAutoUpdater } from './utils/autoUpdater';
import { AlertCircle, CheckCircle, Info } from 'lucide-react';

function AppContent() {
  const {
    activeTab,
    setActiveTab,
    toastMessage,
    recentSalesModalOpen,
    setRecentSalesModalOpen,
    rentSettingsModalOpen,
    setRentSettingsModalOpen,
    isCartOpen,
    setIsCartOpen,
    cartItemCount,
    closeAllModals,
    showToast
  } = useStore();

  const { isOwnerMode, currentTenant, setPaymentModalOpen } = useTenant();
  const canAddStock = Boolean(currentTenant?.cashierPermissions?.canAddStock);
  const canViewStock = Boolean(currentTenant?.cashierPermissions?.canViewStock);

  // Lock cashier strictly to allowed screens
  React.useEffect(() => {
    if (!isOwnerMode) {
      if (activeTab === 'calendar' || activeTab === 'summary') {
        setActiveTab('sell');
      } else if (activeTab === 'add' && !canAddStock) {
        setActiveTab('sell');
      } else if (activeTab === 'inventory' && !canViewStock) {
        setActiveTab('sell');
      }
    }
  }, [isOwnerMode, activeTab, canAddStock, canViewStock, setActiveTab]);

  // Listen for OTA auto-update notifications
  React.useEffect(() => {
    const onOtaToast = (e) => {
      if (e?.detail?.message && showToast) {
        showToast(e.detail.message, 'info');
      }
    };
    window.addEventListener('boutiquepos-ota-toast', onOtaToast);
    return () => window.removeEventListener('boutiquepos-ota-toast', onOtaToast);
  }, [showToast]);

  // Desktop Keyboard Shortcuts (F2 or / = Focus Search, Enter = Checkout, Esc = Close Modal)
  React.useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target;
      const tag = target?.tagName?.toLowerCase();
      const isTyping =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        closeAllModals();
        setPaymentModalOpen(false);
        return;
      }

      if (isTyping) return;

      if (e.key === 'F2' || e.key === '/') {
        e.preventDefault();
        if (activeTab !== 'sell') {
          setActiveTab('sell');
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent('boutiquepos-focus-search'));
          }, 50);
        } else {
          window.dispatchEvent(new CustomEvent('boutiquepos-focus-search'));
        }
        return;
      }

      if (e.key === 'Enter' && tag !== 'button' && tag !== 'a') {
        if (isCartOpen) {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent('boutiquepos-checkout-enter'));
        } else if (cartItemCount > 0 && activeTab === 'sell') {
          e.preventDefault();
          setIsCartOpen(true);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, setActiveTab, isCartOpen, setIsCartOpen, cartItemCount, closeAllModals, setPaymentModalOpen]);

  return (
    <div className="min-h-screen bg-stone-100/70 text-stone-900 flex flex-col justify-between lg:pl-64 selection:bg-boutique-200">
      {/* Top Mobile Navbar */}
      <Navbar />

      {/* Global Broadcast Announcement Banner (from Admin Console) */}
      <GlobalAnnouncementBanner />

      {/* Subscription / 7-Day Trial Top Sticky Banner */}
      <TrialBanner />

      {/* Main Tab Screen */}
      <main className="flex-1 w-full max-w-md lg:max-w-none mx-auto">
        {activeTab === 'sell' && <PosScreen />}
        {activeTab === 'add' && <AddStockScreen />}
        {activeTab === 'inventory' && <StockListScreen />}
        {activeTab === 'calendar' && <CalendarHistoryScreen />}
        {activeTab === 'summary' && <DailySummaryScreen />}
      </main>

      {/* Slide-up Cart Drawer */}
      <CartDrawer />

      {/* Tap-to-enlarge Pattern Inspection Modal */}
      <ImagePreviewModal />

      {/* Celebratory & Digital Share Receipt Modal */}
      <ReceiptModal />

      {/* Phase 2: Debt Repayment Modal */}
      <RepaymentModal />

      {/* Phase 2: Return / Exchange Modal */}
      <ReturnExchangeModal />

      {/* Phase 2: Stock Correction & Damage Modal */}
      <StockCorrectionModal />

      {/* Phase 2: Recent Transactions Modal */}
      <RecentTransactionsModal
        isOpen={recentSalesModalOpen}
        onClose={() => setRecentSalesModalOpen(false)}
      />

      {/* Phase 3: Deadstock Clearance Pricing Modal */}
      <ClearancePriceModal />

      {/* Shop Rent Settings Modal */}
      <RentSettingsModal
        isOpen={rentSettingsModalOpen}
        onClose={() => setRentSettingsModalOpen(false)}
      />

      {/* Subscription Activation Welcome & Demo Clear Prompt Modal */}
      <ActivationWelcomeModal />

      {/* Hard Paywall Modal (locks screens when trial expires) */}
      <PaywallModal />

      {/* Telebirr 800 ETB Payment Submission & Review Countdown Modal */}
      <TelebirrPaymentModal />

      {/* Fixed 48px+ Touch Bottom Navigation */}
      <BottomNav />

      {/* Toast Notification Alert */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-xs animate-in fade-in slide-in-from-top duration-200">
          <div
            className={`px-3.5 py-2.5 rounded-2xl shadow-float flex items-center space-x-2 text-xs font-bold ${
              toastMessage.type === 'error' || toastMessage.type === 'warning'
                ? 'bg-red-900 text-white'
                : toastMessage.type === 'success'
                ? 'bg-emerald-900 text-white'
                : 'bg-stone-900 text-white'
            }`}
          >
            {toastMessage.type === 'error' || toastMessage.type === 'warning' ? (
              <AlertCircle className="w-4 h-4 text-red-300 shrink-0" />
            ) : toastMessage.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-300 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-boutique-300 shrink-0" />
            )}
            <span className="flex-1 leading-tight">{toastMessage.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function MainRouter() {
  const { currentTenant, viewRoute, isPinUnlocked, isPartnerView } = useTenant();
  const runningInNativeShell = isNativeApp();

  const [isWebPosRoute, setIsWebPosRoute] = React.useState(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      if (hash === '#welcome' || path === '/welcome') return false;
      return path === '/pos' || path.startsWith('/pos/') || hash === '#pos';
    }
    return false;
  });

  // Lock mobile portrait orientation in Capacitor Android shell (< 768px)
  React.useEffect(() => {
    lockMobilePortraitOrientation();
  }, []);

  React.useEffect(() => {
    const handleRoute = () => {
      const hash = window.location.hash.toLowerCase();
      const path = window.location.pathname.toLowerCase();
      if (hash === '#welcome' || path === '/welcome') {
        setIsWebPosRoute(false);
      } else if (path === '/pos' || path.startsWith('/pos/') || hash === '#pos') {
        setIsWebPosRoute(true);
      } else if (!runningInNativeShell && path === '/') {
        setIsWebPosRoute(false);
      }
    };
    window.addEventListener('hashchange', handleRoute);
    window.addEventListener('popstate', handleRoute);
    return () => {
      window.removeEventListener('hashchange', handleRoute);
      window.removeEventListener('popstate', handleRoute);
    };
  }, [runningInNativeShell]);

  const enterWebPos = () => {
    setIsWebPosRoute(true);
    try {
      if (typeof window !== 'undefined' && window.location.pathname === '/') {
        window.history.pushState({}, '', '/pos');
      }
    } catch {}
  };

  // Stealth Back-Office Console route (/admin, #ops-console-master, #ops-vault-k89z)
  if (viewRoute === 'admin') {
    return <StealthAdminConsole />;
  }

  // Web Browser Visitors on `/` or `/welcome` (without explicit `/pos` or Partner View) -> Marketing & Software Download Portal
  if (!runningInNativeShell && !isWebPosRoute && !isPartnerView) {
    return <LandingPage onEnterApp={enterWebPos} />;
  }

  // Installed Native App (Tauri Windows / Capacitor Android) or Web `/pos` route:
  // First-time launch -> Direct Auth / 7-Day Trial screen (never trap native app on web download page)
  if (!currentTenant) {
    return <AuthScreen onClose={() => {
      if (!runningInNativeShell) {
        setIsWebPosRoute(false);
        try { window.history.pushState({}, '', '/'); } catch {}
      }
    }} />;
  }

  // Part 1: Blocked User Screen Enforcement (Disallow bypass, redirect to Telegram support)
  if (currentTenant.isBlocked) {
    return <BlockedUserScreen />;
  }

  // Tier 2: Daily Quick-Lock Screen (Banking/iOS style 4-digit PIN lock)
  if (!isPinUnlocked && !isPartnerView) {
    return <QuickLockScreen />;
  }

  // Active shop counter portal scoped to current tenant
  return (
    <StoreProvider>
      <AppContent />
    </StoreProvider>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }
  handleResume = () => {
    this.setState({ hasError: false, error: null });
  };
  handleReload = () => {
    try {
      if ('caches' in window) {
        caches.keys().then((names) => {
          for (const name of names) caches.delete(name);
        });
      }
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          for (const reg of regs) reg.unregister();
        });
      }
    } catch {}
    window.location.href = window.location.origin + window.location.pathname + '?ts=' + Date.now();
  };
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-stone-100 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-boutique-100 text-boutique-700 flex items-center justify-center text-2xl shadow-inner mb-4">
            ⚠️
          </div>
          <h2 className="text-lg font-black text-stone-900 mb-1">POS Recovering</h2>
          <p className="text-xs text-stone-500 max-w-xs mb-3">
            {this.state.error?.message || 'A temporary visual conflict occurred. Tap below to continue.'}
          </p>
          <p className="text-[11px] text-emerald-700 font-semibold mb-5 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
            🛡️ All your store products, debt books, and sales records are 100% safe and intact.
          </p>
          <div className="flex flex-col sm:flex-row items-center gap-2">
            <button
              onClick={this.handleResume}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs active-press transition"
            >
              Resume Counter
            </button>
            <button
              onClick={this.handleReload}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white font-bold text-xs shadow-md shadow-boutique-600/30 active-press transition"
            >
              Safe Reload & Clear Cache
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  React.useEffect(() => {
    initAutoUpdater();
  }, []);

  return (
    <ErrorBoundary>
      <LanguageProvider>
        <TenantProvider>
          <MainRouter />
        </TenantProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
