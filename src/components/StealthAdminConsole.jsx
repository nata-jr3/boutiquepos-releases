import React, { useState, useEffect, useMemo } from 'react';
import {
  useTenant,
  MASTER_ADMIN_PASSCODE,
  SUBSCRIPTION_MONTHLY_FEE_ETB,
  MASTER_TELEBIRR_ACCOUNT
} from '../context/TenantContext';
import { supabaseSync } from '../utils/supabaseSync';
import { supabase, SUPABASE_URL } from '../utils/supabaseClient';
import { SUPABASE_SQL_SCHEMA, SUPABASE_SQL_EDITOR_URL } from '../utils/supabaseSchema';
import { getRecentSecurityLogs, AUDIT_EVENT_TYPES } from '../utils/auditLogger';
import {
  ShieldCheck,
  Lock,
  Store,
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  CreditCard,
  DollarSign,
  Search,
  ExternalLink,
  Trash2,
  RefreshCw,
  Eye,
  X,
  Check,
  ChevronRight,
  TrendingUp,
  FileText,
  KeyRound,
  ArrowLeft,
  Database,
  Terminal,
  Copy,
  Send,
  Megaphone,
  Phone,
  ShieldAlert,
  Gift,
  SlidersHorizontal,
  Sparkles,
  Plus,
  Award
} from 'lucide-react';
import { formatETB } from '../utils/constants';
import { playTapSound, playSuccessChime, playWarningSound } from '../utils/sound';
import confetti from 'canvas-confetti';

export default function StealthAdminConsole() {
  const {
    tenants,
    isMasterAdminAuthenticated,
    adminLogin,
    adminLogout,
    adminApprovePayment,
    adminRejectPayment,
    adminAdjustSubscription,
    adminExtendSubscription,
    adminExtendTrial,
    adminSetTenantStatus,
    adminWipeTenantData,
    adminResetTenantDemo,
    adminDeleteTenant,
    adminToggleBlockTenant,
    switchTenant,
    closeStealthAdmin,
    paymentSubmissions = [],
    systemAnnouncements = [],
    createAnnouncement,
    toggleAnnouncementActive,
    deleteAnnouncement,
    getReferralStats,
    getTelegramApprovalShareUrl,
    getTelegramRenewalReminderUrl
  } = useTenant();

  // Navigation tab: 'payments' | 'expiring' | 'revenue' | 'broadcast' | 'security' | 'tenants'
  const [activeAdminTab, setActiveAdminTab] = useState('payments');

  // Auth & Search
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals & Action States
  const [previewScreenshot, setPreviewScreenshot] = useState(null);
  const [approvalModalTenant, setApprovalModalTenant] = useState(null);
  const [approvalSubmissionId, setApprovalSubmissionId] = useState(null);
  const [rejectionModalTenant, setRejectionModalTenant] = useState(null);
  const [rejectionSubmissionId, setRejectionSubmissionId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('Transaction ID not found in Telebirr statement');
  const [adjustModalTenant, setAdjustModalTenant] = useState(null);
  const [adjustDaysInput, setAdjustDaysInput] = useState(30);
  const [sqlModalOpen, setSqlModalOpen] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [isPingingDb, setIsPingingDb] = useState(false);
  const [dbPingInfo, setDbPingInfo] = useState(null);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [approvedTelegramShareUrl, setApprovedTelegramShareUrl] = useState(null);

  // New Announcement Form State
  const [newAnnAm, setNewAnnAm] = useState('');
  const [newAnnEn, setNewAnnEn] = useState('');
  const [newAnnActive, setNewAnnActive] = useState(true);

  // Security Feed State
  const [securityLogs, setSecurityLogs] = useState([]);
  const [deviceRegistries, setDeviceRegistries] = useState([]);
  const [isLoadingSecurity, setIsLoadingSecurity] = useState(false);
  const [securityFilter, setSecurityFilter] = useState('all');

  // Load Security Logs & Device Registries when tab opens
  useEffect(() => {
    if (activeAdminTab === 'security' && isMasterAdminAuthenticated) {
      loadSecurityFeed();
    }
  }, [activeAdminTab, isMasterAdminAuthenticated]);

  const loadSecurityFeed = async () => {
    setIsLoadingSecurity(true);
    try {
      // 1. Fetch recent audit logs from Supabase or IndexedDB
      if (supabase) {
        const { data: auditData } = await supabase
          .from('audit_logs')
          .select('*')
          .order('timestamp', { ascending: false })
          .limit(60);
        if (auditData) setSecurityLogs(auditData);
      }
      if (!securityLogs || securityLogs.length === 0) {
        const localLogs = await getRecentSecurityLogs(null, 50);
        if (localLogs) setSecurityLogs(localLogs);
      }

      // 2. Fetch device trial registry from Supabase
      if (supabase) {
        const { data: regData } = await supabase
          .from('device_trial_registry')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(40);
        if (regData) setDeviceRegistries(regData);
      }
    } catch (e) {
      console.debug('Security feed load notice', e);
    } finally {
      setIsLoadingSecurity(false);
    }
  };

  const handlePingDb = async () => {
    setIsPingingDb(true);
    playTapSound();
    const res = await supabaseSync.checkConnection();
    setDbPingInfo(res);
    setIsPingingDb(false);
    if (res.ok) {
      playSuccessChime();
    }
  };

  const handleCopySqlSchema = () => {
    playSuccessChime();
    navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 3000);
  };

  const handleSyncAllTenantsCloud = async () => {
    setIsSyncingAll(true);
    playTapSound();
    const ok = await supabaseSync.syncTenants(tenants);
    setIsSyncingAll(false);
    if (ok) playSuccessChime();
  };

  // 1. Passcode Gate Screen
  if (!isMasterAdminAuthenticated) {
    const handleAuthSubmit = (e) => {
      e.preventDefault();
      setAuthError('');
      const res = adminLogin(passcode);
      if (!res.success) {
        playWarningSound();
        setAuthError(res.message);
      } else {
        playSuccessChime();
      }
    };

    return (
      <div className="min-h-screen bg-stone-900 text-white flex flex-col justify-center items-center p-4 selection:bg-boutique-600">
        <div className="w-full max-w-sm bg-stone-800/90 border border-stone-700/80 rounded-3xl p-6 shadow-2xl backdrop-blur-md space-y-5">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto shadow-inner">
              <KeyRound className="w-7 h-7 text-amber-400" />
            </div>
            <h1 className="text-lg font-black tracking-tight text-stone-100">
              Stealth Operations Vault
            </h1>
            <p className="text-xs text-stone-400 font-medium">
              Confidential Multi-Tenant Master Control (#ops-console-master)
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-red-950/80 border border-red-800 text-red-200 text-xs rounded-2xl font-bold flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-300 mb-1.5">
                Master Secret Passcode:
              </label>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Passcode: Admin@2026"
                className="w-full px-4 py-3 rounded-2xl bg-stone-900 border border-stone-700 text-white font-mono text-sm focus:outline-hidden focus:border-amber-400 focus:ring-1 focus:ring-amber-400"
                autoFocus
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 px-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs shadow-lg shadow-amber-500/20 active-press transition"
            >
              Unlock Master Console
            </button>
          </form>

          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={closeStealthAdmin}
              className="text-xs text-stone-400 hover:text-white transition flex items-center justify-center space-x-1 mx-auto"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Mobile Boutique Counter</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Calculations & Analytics ---

  // 1. Payment Submissions
  const pendingSubmissions = paymentSubmissions.filter((s) => s.status === 'pending');
  const approvedSubmissions = paymentSubmissions.filter((s) => s.status === 'approved');
  const rejectedSubmissions = paymentSubmissions.filter((s) => s.status === 'rejected');

  // Aggregated Approved Payments
  const allApprovedPayments = tenants.flatMap((t) => {
    const list = [];
    if (Array.isArray(t.paymentHistory)) {
      t.paymentHistory.forEach((ph) => {
        list.push({
          id: ph.id || `pay_${ph.txId}`,
          shop_name: t.shopName,
          phone: t.phone,
          amount_etb: ph.amount || 800,
          telebirr_tx_id: ph.txId,
          plan_name: ph.planName || '1 Month',
          created_at: ph.approvedAt || new Date().toISOString()
        });
      });
    }
    return list;
  });

  // All-Time Verified Cash
  const allTimeCashETB = allApprovedPayments.reduce(
    (sum, p) => sum + (Number(p.amount_etb) || Number(p.amount) || 0),
    0
  );

  // Current Month Verified Cash
  const currentMonthCashETB = allApprovedPayments.reduce((sum, p) => {
    const now = new Date();
    const d = new Date(p.created_at || 0);
    if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
      return sum + (Number(p.amount_etb) || Number(p.amount) || 0);
    }
    return sum;
  }, 0);

  // Conversion Percentage
  const paidTenantsCount = tenants.filter(
    (t) => t.status === 'active_paid' || (t.paymentHistory && t.paymentHistory.length > 0)
  ).length;
  const conversionRate =
    tenants.length > 0 ? (paidTenantsCount / tenants.length) * 100 : 0;

  // Overview Counts
  const totalShops = tenants.length;
  const activePaidShops = tenants.filter((t) => t.status === 'active_paid').length;
  const trialShops = tenants.filter((t) => t.status === 'trial').length;
  const expiredShops = tenants.filter((t) => t.status === 'expired_locked').length;
  const monthlyRevenueETB = activePaidShops * SUBSCRIPTION_MONTHLY_FEE_ETB;

  // 2. Expiring Radar (≤ 3 Days)
  const nowMs = Date.now();
  const threeDaysMs = 3 * 86400000;
  const twoDaysAgoMs = nowMs - 2 * 86400000;

  const expiringTenants = tenants
    .map((t) => {
      let expiryMs = null;
      let isTrial = false;
      if (t.status === 'trial' && t.trialEndsAt) {
        expiryMs = new Date(t.trialEndsAt).getTime();
        isTrial = true;
      } else if (t.status === 'active_paid' && t.subscriptionEndsAt) {
        expiryMs = new Date(t.subscriptionEndsAt).getTime();
        isTrial = false;
      } else if (t.status === 'expired_locked') {
        expiryMs = t.subscriptionEndsAt
          ? new Date(t.subscriptionEndsAt).getTime()
          : t.trialEndsAt
          ? new Date(t.trialEndsAt).getTime()
          : nowMs;
        isTrial = !t.subscriptionEndsAt;
      }

      if (!expiryMs) return null;

      const diffMs = expiryMs - nowMs;
      const diffDays = Math.ceil(diffMs / 86400000);

      // Within 3 days ahead or expired within last 48 hours
      if (diffMs <= threeDaysMs && expiryMs >= twoDaysAgoMs) {
        return {
          tenant: t,
          expiryMs,
          diffDays,
          diffHours: Math.round(diffMs / 3600000),
          isTrial,
          isExpired: diffMs <= 0
        };
      }
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => a.expiryMs - b.expiryMs);

  // 3. Top Referring Stores
  const topReferringStores = tenants
    .map((t) => {
      const stats = getReferralStats(t);
      return {
        shopName: t.shopName,
        ownerName: t.ownerName,
        phone: t.phone,
        referralCode: stats.referralCode,
        referredCount: stats.referredCount,
        freeMonthsEarned: stats.freeMonthsEarned
      };
    })
    .filter((s) => s.referredCount > 0 || s.freeMonthsEarned > 0)
    .sort((a, b) => b.freeMonthsEarned - a.freeMonthsEarned || b.referredCount - a.referredCount);

  // 4. Duplicate Tx ID Map for fraud detection
  const txCountMap = {};
  paymentSubmissions.forEach((s) => {
    if (s.telebirr_tx_id) {
      txCountMap[s.telebirr_tx_id] = (txCountMap[s.telebirr_tx_id] || 0) + 1;
    }
  });

  // Filtered tenants for directory
  const filteredTenants = tenants.filter((t) => {
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        t.shopName?.toLowerCase().includes(q) ||
        t.ownerName?.toLowerCase().includes(q) ||
        t.phone?.includes(q)
      );
    }
    return true;
  });

  // Handlers
  const handleConfirmApproval = (wipeDemoData) => {
    if (!approvalModalTenant) return;
    const planDays = approvalModalTenant.pendingPayment?.planDays || 30;
    const res = adminApprovePayment(
      approvalModalTenant.phone,
      wipeDemoData,
      planDays,
      approvalSubmissionId
    );
    if (res && res.telegramUrl) {
      setApprovedTelegramShareUrl(res.telegramUrl);
    }
    setApprovalModalTenant(null);
    setApprovalSubmissionId(null);
    playSuccessChime();
    try {
      confetti({ particleCount: 50, spread: 75, origin: { y: 0.5 } });
    } catch {}
  };

  const handleConfirmRejection = () => {
    if (!rejectionModalTenant) return;
    adminRejectPayment(rejectionModalTenant.phone, rejectionReason, rejectionSubmissionId);
    setRejectionModalTenant(null);
    setRejectionSubmissionId(null);
    playWarningSound();
  };

  const handleCreateAnnouncement = (e) => {
    e.preventDefault();
    if (!newAnnAm.trim() && !newAnnEn.trim()) return;
    createAnnouncement({
      message_am: newAnnAm || newAnnEn,
      message_en: newAnnEn || newAnnAm,
      is_active: newAnnActive
    });
    setNewAnnAm('');
    setNewAnnEn('');
    playSuccessChime();
  };

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col font-sans selection:bg-amber-500 selection:text-stone-900">
      {/* Top Admin Header Bar */}
      <header className="sticky top-0 z-40 bg-stone-900/95 backdrop-blur-md border-b border-stone-800 px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center font-black shadow-md">
              <ShieldCheck className="w-5 h-5 text-stone-950" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-black text-sm tracking-tight text-white">
                  Stealth Super-Console
                </span>
                <span className="text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/30">
                  #ops-console-master
                </span>
              </div>
              <p className="text-[11px] text-stone-400">
                Payment Verification, Expiring Radar & Broadcast System
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setSqlModalOpen(true);
                handlePingDb();
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 font-bold text-xs border border-emerald-800/80 flex items-center space-x-1.5 active-press transition"
              title="Supabase PostgreSQL Database Settings & SQL Schema"
            >
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Supabase DB</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                closeStealthAdmin();
              }}
              className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold text-xs border border-stone-700 flex items-center space-x-1.5 active-press transition"
            >
              <Store className="w-3.5 h-3.5 text-boutique-400" />
              <span className="hidden sm:inline">Boutique Counter</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                adminLogout();
              }}
              className="px-3 py-1.5 rounded-xl bg-red-950 hover:bg-red-900 text-red-300 font-bold text-xs border border-red-800/60 active-press transition"
            >
              Lock Vault
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* Module 3: Top Revenue Breakdown & Conversion Metrics Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {/* 1. Current Month Verified Cash */}
          <div className="bg-stone-900/90 rounded-2xl p-3.5 border border-stone-800 shadow-sm space-y-1">
            <div className="flex justify-between items-center text-emerald-400 text-xs font-semibold">
              <span>This Month Cash</span>
              <DollarSign className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-xl sm:text-2xl font-black text-emerald-400">
              {formatETB(currentMonthCashETB)}
            </p>
            <p className="text-[10px] text-stone-500 font-medium">Verified Telebirr</p>
          </div>

          {/* 2. All-Time Verified Cash */}
          <div className="bg-stone-900/90 rounded-2xl p-3.5 border border-stone-800 shadow-sm space-y-1">
            <div className="flex justify-between items-center text-amber-400 text-xs font-semibold">
              <span>All-Time Cash</span>
              <TrendingUp className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-xl sm:text-2xl font-black text-amber-300">
              {formatETB(allTimeCashETB)}
            </p>
            <p className="text-[10px] text-stone-500 font-medium">Total Lifetime Income</p>
          </div>

          {/* 3. Trial-to-Paid Conversion % */}
          <div className="bg-stone-900/90 rounded-2xl p-3.5 border border-stone-800 shadow-sm space-y-1">
            <div className="flex justify-between items-center text-sky-400 text-xs font-semibold">
              <span>Trial Conversion</span>
              <CheckCircle2 className="w-4 h-4 text-sky-400" />
            </div>
            <p className="text-xl sm:text-2xl font-black text-sky-300">
              {conversionRate.toFixed(1)}%
            </p>
            <p className="text-[10px] text-stone-500 font-medium">
              {paidTenantsCount} of {totalShops} Shops Paid
            </p>
          </div>

          {/* 4. Active Paid Subscribers & MRR */}
          <div className="bg-stone-900/90 rounded-2xl p-3.5 border border-stone-800 shadow-sm space-y-1">
            <div className="flex justify-between items-center text-purple-400 text-xs font-semibold">
              <span>Active MRR</span>
              <Store className="w-4 h-4 text-purple-400" />
            </div>
            <p className="text-xl sm:text-2xl font-black text-purple-300">
              {formatETB(monthlyRevenueETB)}
            </p>
            <p className="text-[10px] text-stone-500 font-medium">
              {activePaidShops} Paid Boutique{activePaidShops === 1 ? '' : 's'}
            </p>
          </div>

          {/* 5. Pending Review Queue Value */}
          <div className="bg-stone-900/90 rounded-2xl p-3.5 border border-stone-800 shadow-sm space-y-1 col-span-2 md:col-span-1">
            <div className="flex justify-between items-center text-boutique-400 text-xs font-semibold">
              <span>Pending Queue</span>
              <span className="w-2 h-2 rounded-full bg-boutique-500 animate-pulse" />
            </div>
            <p className="text-xl sm:text-2xl font-black text-white">
              {pendingSubmissions.length}
            </p>
            <p className="text-[10px] text-boutique-400 font-medium">
              Awaiting Verification
            </p>
          </div>
        </div>

        {/* Console Navigation Tab Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-stone-800">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveAdminTab('payments');
            }}
            className={`py-2.5 px-4 rounded-2xl text-xs font-black transition flex items-center space-x-2 shrink-0 active-press ${
              activeAdminTab === 'payments'
                ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20'
                : 'bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Pending Payments</span>
            {pendingSubmissions.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-red-600 text-white ml-1">
                {pendingSubmissions.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveAdminTab('expiring');
            }}
            className={`py-2.5 px-4 rounded-2xl text-xs font-black transition flex items-center space-x-2 shrink-0 active-press ${
              activeAdminTab === 'expiring'
                ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20'
                : 'bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Expiring Radar (≤ 3d)</span>
            {expiringTenants.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-400 text-stone-950 ml-1">
                {expiringTenants.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveAdminTab('revenue');
            }}
            className={`py-2.5 px-4 rounded-2xl text-xs font-black transition flex items-center space-x-2 shrink-0 active-press ${
              activeAdminTab === 'revenue'
                ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20'
                : 'bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Revenue & Referrals</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveAdminTab('broadcast');
            }}
            className={`py-2.5 px-4 rounded-2xl text-xs font-black transition flex items-center space-x-2 shrink-0 active-press ${
              activeAdminTab === 'broadcast'
                ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20'
                : 'bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>Announcements</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveAdminTab('security');
            }}
            className={`py-2.5 px-4 rounded-2xl text-xs font-black transition flex items-center space-x-2 shrink-0 active-press ${
              activeAdminTab === 'security'
                ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20'
                : 'bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>Security Alerts</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveAdminTab('tenants');
            }}
            className={`py-2.5 px-4 rounded-2xl text-xs font-black transition flex items-center space-x-2 shrink-0 active-press ${
              activeAdminTab === 'tenants'
                ? 'bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20'
                : 'bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>Tenants Directory ({totalShops})</span>
          </button>
        </div>

        {/* ============================================================ */}
        {/* TAB 1: PENDING TELEBIRR PAYMENTS VERIFICATION QUEUE          */}
        {/* ============================================================ */}
        {activeAdminTab === 'payments' && (
          <section className="bg-stone-900 rounded-3xl border border-stone-800 p-5 shadow-lg space-y-4 animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center font-bold">
                  <CreditCard className="w-4 h-4 text-purple-400" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="text-sm font-black text-white">
                      Telebirr Payment Submission Queue
                    </h2>
                    <span className="text-xs font-black px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40">
                      {pendingSubmissions.length} Pending
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400">
                    Verify Transaction ID & bank slip screenshot, then approve to unlock tier capabilities
                  </p>
                </div>
              </div>
            </div>

            {pendingSubmissions.length === 0 ? (
              <div className="py-12 text-center text-stone-500 text-xs font-medium space-y-1">
                <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto opacity-70" />
                <p className="text-stone-300 font-bold">All clear! No pending payments in queue.</p>
                <p className="text-[11px] text-stone-500">
                  New submissions from boutique merchants will appear here in real-time.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {pendingSubmissions.map((sub) => {
                  const matchingTenant = tenants.find((t) => t.phone === sub.phone) || {
                    phone: sub.phone,
                    shopName: sub.shop_name,
                    pendingPayment: {
                      txId: sub.telebirr_tx_id,
                      planName: sub.plan_name || sub.selected_plan,
                      planDays: sub.plan_days || 30,
                      amount: sub.amount_etb,
                      receiptImage: sub.receipt_image
                    }
                  };

                  const isDupTx = txCountMap[sub.telebirr_tx_id] > 1;
                  const elapsedMin = Math.round(
                    (Date.now() - new Date(sub.created_at).getTime()) / 60000
                  );

                  return (
                    <div
                      key={sub.id || sub.telebirr_tx_id}
                      className="bg-stone-950/80 rounded-2xl p-4 border border-purple-900/60 shadow-md space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="font-extrabold text-sm text-white">
                              {sub.shop_name}
                            </h3>
                            <p className="text-[11px] text-stone-400 font-medium">
                              Phone: <span className="font-mono text-purple-300 font-bold">{sub.phone}</span>
                            </p>
                          </div>
                          <span className="text-[10px] font-bold text-stone-400 bg-stone-900 px-2 py-0.5 rounded-md border border-stone-800">
                            {elapsedMin}m ago
                          </span>
                        </div>

                        {/* Tx ID Box */}
                        <div className="p-2.5 bg-stone-900/80 rounded-xl border border-stone-800 space-y-1.5 text-xs">
                          <div className="flex justify-between items-center">
                            <span className="text-stone-400 font-medium">Telebirr TxID:</span>
                            <div className="flex items-center space-x-1">
                              <span className="font-mono font-black text-amber-300 text-xs">
                                {sub.telebirr_tx_id}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  playTapSound();
                                  navigator.clipboard.writeText(sub.telebirr_tx_id);
                                }}
                                className="p-1 text-stone-400 hover:text-white"
                                title="Copy TxID"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          {isDupTx && (
                            <div className="p-1.5 rounded-lg bg-red-950/80 text-red-300 border border-red-800/80 text-[10px] font-black flex items-center space-x-1">
                              <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                              <span>⚠️ DUPLICATE TX ID DETECTED ({txCountMap[sub.telebirr_tx_id]}x)! Verify bank statement.</span>
                            </div>
                          )}

                          <div className="flex justify-between">
                            <span className="text-stone-400 font-medium">Plan:</span>
                            <span className="font-extrabold text-sky-400">
                              {sub.plan_name || sub.selected_plan} ({sub.plan_days || 30} Days)
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-stone-400 font-medium">Fee:</span>
                            <span className="font-extrabold text-emerald-400">
                              {Number(sub.amount_etb).toLocaleString()} ETB
                            </span>
                          </div>
                        </div>

                        {/* Clickable Screenshot Preview */}
                        {sub.receipt_image && (
                          <div className="space-y-1">
                            <span className="text-[10px] font-bold text-stone-400 block">
                              Attached Payment Slip:
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                playTapSound();
                                setPreviewScreenshot(sub.receipt_image);
                              }}
                              className="w-full relative group overflow-hidden rounded-xl border border-stone-800 bg-stone-900 active-press"
                            >
                              <img
                                src={sub.receipt_image}
                                alt="Telebirr slip thumbnail"
                                className="w-full h-28 object-contain bg-white/5 transition group-hover:scale-102"
                              />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-xs font-bold text-white space-x-1">
                                <Eye className="w-4 h-4" />
                                <span>Zoom Screenshot</span>
                              </div>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Decision Action Buttons */}
                      <div className="pt-2 border-t border-stone-800 flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setApprovalModalTenant(matchingTenant);
                            setApprovalSubmissionId(sub.id);
                          }}
                          className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-black text-xs shadow-md shadow-emerald-600/20 active-press transition flex items-center justify-center space-x-1"
                        >
                          <Check className="w-3.5 h-3.5 text-stone-950" />
                          <span>Approve & Activate</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setRejectionModalTenant(matchingTenant);
                            setRejectionSubmissionId(sub.id);
                          }}
                          className="py-2 px-3 rounded-xl bg-stone-800 hover:bg-red-950/80 text-stone-300 hover:text-red-300 font-bold text-xs border border-stone-700 hover:border-red-800 active-press transition"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ============================================================ */}
        {/* TAB 2: EXPIRING TRIAL & RENEWAL RADAR (≤ 3 DAYS)            */}
        {/* ============================================================ */}
        {activeAdminTab === 'expiring' && (
          <section className="bg-stone-900 rounded-3xl border border-stone-800 p-5 shadow-lg space-y-4 animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-bold">
                  <Clock className="w-4 h-4 text-amber-400" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-white">
                    Expiring Trial & Renewal Radar (≤ 3 Days)
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    Proactive merchant outreach: 1-click Telegram renewal links and first-month promo offers
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30">
                {expiringTenants.length} Boutiques Need Follow-Up
              </span>
            </div>

            {expiringTenants.length === 0 ? (
              <div className="py-12 text-center text-stone-500 text-xs font-medium space-y-1">
                <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto opacity-70" />
                <p className="text-stone-300 font-bold">All boutiques have healthy active licenses!</p>
                <p className="text-[11px] text-stone-500">
                  No accounts are expiring in the next 3 days.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {expiringTenants.map(({ tenant, diffDays, diffHours, isTrial, isExpired }) => {
                  const telegramFollowUpUrl = getTelegramRenewalReminderUrl(
                    tenant,
                    diffDays,
                    isTrial
                  );

                  return (
                    <div
                      key={tenant.phone}
                      className={`rounded-2xl p-4 border space-y-3 flex flex-col justify-between ${
                        isExpired
                          ? 'bg-red-950/40 border-red-800/80'
                          : diffDays <= 1
                          ? 'bg-amber-950/40 border-amber-800/80'
                          : 'bg-stone-950/80 border-stone-800'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="font-extrabold text-sm text-white">{tenant.shopName}</h3>
                            <p className="text-[11px] text-stone-400">
                              {tenant.ownerName} &middot;{' '}
                              <span className="font-mono text-amber-300 font-bold">{tenant.phone}</span>
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                              isExpired
                                ? 'bg-red-900/60 text-red-200 border-red-700'
                                : isTrial
                                ? 'bg-amber-900/60 text-amber-200 border-amber-700'
                                : 'bg-emerald-900/60 text-emerald-200 border-emerald-700'
                            }`}
                          >
                            {isExpired ? '🔒 Expired' : isTrial ? '⏳ Trial' : '🟢 Paid'}
                          </span>
                        </div>

                        {/* Timing indicator */}
                        <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-800 space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="text-stone-400">Status:</span>
                            <span className="font-bold text-stone-200">
                              {isTrial ? '7-Day Free Trial' : 'Active Subscription'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-stone-400">Timeline:</span>
                            <span
                              className={`font-mono font-black ${
                                isExpired
                                  ? 'text-red-400'
                                  : diffDays <= 1
                                  ? 'text-amber-400'
                                  : 'text-emerald-400'
                              }`}
                            >
                              {isExpired
                                ? 'Expired (Locked)'
                                : diffHours <= 24
                                ? `${diffHours} Hours Remaining`
                                : `${diffDays} Days Remaining`}
                            </span>
                          </div>
                          {isTrial && (
                            <div className="pt-1 border-t border-stone-800/80 flex items-center justify-between text-[11px] text-amber-300 font-semibold">
                              <span>Special Offer:</span>
                              <span>50% Welcome Deal (400 ETB)</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Outreach Actions */}
                      <div className="pt-2 border-t border-stone-800 flex items-center space-x-2">
                        <a
                          href={telegramFollowUpUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => playTapSound()}
                          className="flex-1 py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-extrabold text-xs shadow-md shadow-sky-600/20 active-press transition flex items-center justify-center space-x-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Follow Up on Telegram</span>
                        </a>

                        <a
                          href={`tel:${tenant.phone}`}
                          onClick={() => playTapSound()}
                          className="py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold text-xs border border-stone-700 active-press transition flex items-center justify-center"
                          title="Call Merchant"
                        >
                          <Phone className="w-3.5 h-3.5 text-stone-400" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ============================================================ */}
        {/* TAB 3: REVENUE BREAKDOWN & REFERRAL LEADERBOARD              */}
        {/* ============================================================ */}
        {activeAdminTab === 'revenue' && (
          <section className="space-y-6 animate-in fade-in">
            {/* Top Referring Stores Leaderboard */}
            <div className="bg-stone-900 rounded-3xl border border-stone-800 p-5 shadow-lg space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-800 pb-3">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center font-bold">
                    <Gift className="w-4 h-4 text-stone-950" />
                  </div>
                  <div>
                    <h2 className="text-sm font-black text-white">
                      Top Referring Stores Leaderboard
                    </h2>
                    <p className="text-[11px] text-stone-400">
                      Boutiques spreading BoutiquePOS virally & earning 30-day free subscription extensions
                    </p>
                  </div>
                </div>
              </div>

              {topReferringStores.length === 0 ? (
                <div className="py-8 text-center text-stone-500 text-xs font-medium space-y-1">
                  <Award className="w-8 h-8 text-stone-600 mx-auto" />
                  <p>No merchant referral credits recorded yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-[10px] uppercase font-black text-stone-400 bg-stone-950/60 border-b border-stone-800">
                      <tr>
                        <th className="py-2.5 px-3">Rank</th>
                        <th className="py-2.5 px-3">Boutique Shop</th>
                        <th className="py-2.5 px-3">Owner / Phone</th>
                        <th className="py-2.5 px-3">Referral Code</th>
                        <th className="py-2.5 px-3 text-center">Invited Shops</th>
                        <th className="py-2.5 px-3 text-right">Free Months Earned</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-800/80 text-stone-200">
                      {topReferringStores.map((item, idx) => (
                        <tr key={item.phone} className="hover:bg-stone-800/40">
                          <td className="py-3 px-3 font-mono font-bold text-amber-400">
                            #{idx + 1}
                          </td>
                          <td className="py-3 px-3 font-extrabold text-white">
                            {item.shopName}
                          </td>
                          <td className="py-3 px-3">
                            <span className="block text-stone-300 font-medium">{item.ownerName}</span>
                            <span className="font-mono text-stone-400 text-[11px]">{item.phone}</span>
                          </td>
                          <td className="py-3 px-3 font-mono font-black text-sky-400">
                            {item.referralCode}
                          </td>
                          <td className="py-3 px-3 text-center font-bold">
                            <span className="px-2 py-0.5 rounded-full bg-stone-800 border border-stone-700 text-stone-200">
                              {item.referredCount} Boutique{item.referredCount === 1 ? '' : 's'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-black text-emerald-400">
                            +{item.freeMonthsEarned} Month{item.freeMonthsEarned === 1 ? '' : 's'} Free
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                playSuccessChime();
                                adminAdjustSubscription(item.phone, 30);
                              }}
                              className="py-1 px-2.5 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 font-bold text-[11px] border border-emerald-800 active-press transition"
                              title="Award +30 Days Bonus"
                            >
                              +30d Bonus
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ============================================================ */}
        {/* TAB 4: GLOBAL SYSTEM ANNOUNCEMENT BANNER CONTROLLER          */}
        {/* ============================================================ */}
        {activeAdminTab === 'broadcast' && (
          <section className="bg-stone-900 rounded-3xl border border-stone-800 p-5 shadow-lg space-y-5 animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-bold">
                  <Megaphone className="w-4 h-4 text-amber-400" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-white">
                    Global System Announcement Controller
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    Push live banner alerts to all active boutique counters across Ethiopia in real-time
                  </p>
                </div>
              </div>
            </div>

            {/* Compose Announcement Form */}
            <form onSubmit={handleCreateAnnouncement} className="p-4 bg-stone-950/80 rounded-2xl border border-stone-800 space-y-3">
              <h3 className="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center space-x-1.5">
                <Plus className="w-3.5 h-3.5" />
                <span>Compose New Global Broadcast</span>
              </h3>

              <div className="space-y-2">
                <div>
                  <label className="block text-[11px] font-bold text-stone-300 mb-1">
                    Amharic Message (የአማርኛ መልዕክት):
                  </label>
                  <input
                    type="text"
                    value={newAnnAm}
                    onChange={(e) => setNewAnnAm(e.target.value)}
                    placeholder="e.g. 🎉 የቴሌብር ክፍያ አፈጻጸም ዝማኔ፡ እባክዎ ለክፍያ 0904023737 (Natnael) ይጠቀሙ።"
                    className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white placeholder-stone-500 focus:outline-hidden focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-300 mb-1">
                    English Message (የእንግሊዘኛ መልዕክት):
                  </label>
                  <input
                    type="text"
                    value={newAnnEn}
                    onChange={(e) => setNewAnnEn(e.target.value)}
                    placeholder="e.g. 📢 Scheduled maintenance at 2:00 AM UTC. Offline POS counter remains 100% operational."
                    className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white placeholder-stone-500 focus:outline-hidden focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center space-x-2 text-xs text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newAnnActive}
                    onChange={(e) => setNewAnnActive(e.target.checked)}
                    className="rounded border-stone-700 text-amber-500 focus:ring-amber-400"
                  />
                  <span>Activate immediately across all shops</span>
                </label>

                <button
                  type="submit"
                  className="py-2 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs shadow-md shadow-amber-500/20 active-press transition flex items-center space-x-1.5"
                >
                  <Send className="w-3.5 h-3.5 text-stone-950" />
                  <span>Broadcast Announcement</span>
                </button>
              </div>
            </form>

            {/* List of Existing Announcements */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-black uppercase text-stone-400 tracking-wider">
                Active & Previous Announcements ({systemAnnouncements.length})
              </h3>

              {systemAnnouncements.length === 0 ? (
                <div className="py-6 text-center text-stone-500 text-xs">
                  No announcements recorded yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {systemAnnouncements.map((ann) => (
                    <div
                      key={ann.id}
                      className={`p-3.5 rounded-2xl border transition flex items-start justify-between gap-3 ${
                        ann.is_active
                          ? 'bg-amber-950/30 border-amber-500/50 text-white'
                          : 'bg-stone-950/60 border-stone-800 text-stone-400'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              ann.is_active
                                ? 'bg-amber-400 text-stone-950'
                                : 'bg-stone-800 text-stone-400'
                            }`}
                          >
                            {ann.is_active ? '🟢 LIVE ON CLIENT POS' : '⚪ INACTIVE'}
                          </span>
                          <span className="text-[10px] text-stone-500">
                            {new Date(ann.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-white leading-relaxed">
                          🇪🇹 {ann.message_am}
                        </p>
                        {ann.message_en && (
                          <p className="text-[11px] text-stone-400 leading-relaxed">
                            🌐 {ann.message_en}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            toggleAnnouncementActive(ann.id);
                          }}
                          className={`py-1.5 px-3 rounded-xl text-xs font-black border active-press transition ${
                            ann.is_active
                              ? 'bg-stone-800 hover:bg-stone-700 text-amber-300 border-stone-700'
                              : 'bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border-emerald-800'
                          }`}
                        >
                          {ann.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playWarningSound();
                            deleteAnnouncement(ann.id);
                          }}
                          className="p-1.5 rounded-xl bg-stone-800 hover:bg-red-950 text-stone-400 hover:text-red-300 border border-stone-700 hover:border-red-800 active-press transition"
                          title="Delete Announcement"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ============================================================ */}
        {/* TAB 5: PLATFORM SECURITY & ABUSE FEED                        */}
        {/* ============================================================ */}
        {activeAdminTab === 'security' && (
          <section className="bg-stone-900 rounded-3xl border border-stone-800 p-5 shadow-lg space-y-4 animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-red-500/20 text-red-400 border border-red-500/30 flex items-center justify-center font-bold">
                  <ShieldAlert className="w-4 h-4 text-red-400" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-white">
                    Platform Security, Abuse & Anti-Fraud Radar
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    Live detection of duplicate device trial attempts, clock-tampering, and cashier PIN overrides
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={loadSecurityFeed}
                className="py-1.5 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold border border-stone-700 flex items-center space-x-1.5 active-press transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSecurity ? 'animate-spin' : ''}`} />
                <span>Refresh Radar</span>
              </button>
            </div>

            {/* Sub-Filters */}
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setSecurityFilter('all')}
                className={`py-1 px-2.5 rounded-xl text-xs font-bold transition ${
                  securityFilter === 'all'
                    ? 'bg-amber-500 text-stone-950 font-black'
                    : 'bg-stone-950 text-stone-400 border border-stone-800'
                }`}
              >
                All Events
              </button>
              <button
                type="button"
                onClick={() => setSecurityFilter('multi_device')}
                className={`py-1 px-2.5 rounded-xl text-xs font-bold transition ${
                  securityFilter === 'multi_device'
                    ? 'bg-amber-500 text-stone-950 font-black'
                    : 'bg-stone-950 text-stone-400 border border-stone-800'
                }`}
              >
                Device Registry Rejections
              </button>
              <button
                type="button"
                onClick={() => setSecurityFilter('fraud')}
                className={`py-1 px-2.5 rounded-xl text-xs font-bold transition ${
                  securityFilter === 'fraud'
                    ? 'bg-amber-500 text-stone-950 font-black'
                    : 'bg-stone-950 text-stone-400 border border-stone-800'
                }`}
              >
                Cashier Fraud Alerts
              </button>
            </div>

            {/* Feed List */}
            {isLoadingSecurity ? (
              <div className="py-12 text-center text-stone-400 text-xs">
                Scanning security audit trail...
              </div>
            ) : (
              <div className="space-y-2.5">
                {/* 1. Device Registry Rejections */}
                {(securityFilter === 'all' || securityFilter === 'multi_device') &&
                  deviceRegistries.map((reg) => (
                    <div
                      key={`reg_${reg.device_fingerprint}`}
                      className="p-3 bg-stone-950/80 rounded-2xl border border-stone-800 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center space-x-2.5">
                        <div className="w-7 h-7 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold">
                          📱
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-extrabold text-white">Device Trial Registry</span>
                            <span className="text-[10px] font-mono text-stone-400">
                              FP: {reg.device_fingerprint?.substring(0, 10)}...
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-400">
                            Tenant: <span className="text-amber-300 font-bold">{reg.tenant_phone}</span> &middot; Expires:{' '}
                            {new Date(reg.trial_expires_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-800 text-stone-300">
                        {reg.status || 'trial_registered'}
                      </span>
                    </div>
                  ))}

                {/* 2. Cashier & System Audit Logs */}
                {(securityFilter === 'all' || securityFilter === 'fraud') &&
                  securityLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 bg-stone-950/80 rounded-2xl border border-stone-800 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold shrink-0 ${
                            log.event_type === AUDIT_EVENT_TYPES.AUTH_FAILED
                              ? 'bg-red-500/20 text-red-400'
                              : log.event_type === AUDIT_EVENT_TYPES.PRICE_OVERRIDE_ATTEMPT
                              ? 'bg-amber-500/20 text-amber-400'
                              : 'bg-sky-500/20 text-sky-400'
                          }`}
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center space-x-2">
                            <span className="font-extrabold text-white truncate">
                              {log.event_type}
                            </span>
                            <span className="text-[10px] font-mono text-stone-500">
                              {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-300 truncate">
                            <strong className="text-white">🏪 {log.shop_name || `Shop (${log.tenant_phone})`}</strong>
                            {' '}&middot;{' '}
                            <span className="text-amber-400">👤 {log.cashier_name || log.cashier_id}</span>
                            {log.device_fingerprint && (
                              <span className="text-stone-500 text-[10px] ml-1 font-mono">
                                ({log.device_fingerprint.slice(0, 8)}...)
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-900 border border-stone-800 text-stone-300 shrink-0 ml-2">
                        Immutable
                      </span>
                    </div>
                  ))}

                {deviceRegistries.length === 0 && securityLogs.length === 0 && (
                  <div className="py-8 text-center text-stone-500 text-xs">
                    No active security alerts or violations recorded.
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ============================================================ */}
        {/* TAB 6: TENANTS DIRECTORY & SINGLE-SHOP OVERRIDES             */}
        {/* ============================================================ */}
        {activeAdminTab === 'tenants' && (
          <section className="bg-stone-900 rounded-3xl border border-stone-800 p-5 shadow-lg space-y-4 animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-black text-white">
                  Boutique Tenants Directory
                </h2>
                <p className="text-[11px] text-stone-400">
                  Manage accounts, manual overrides, trial extensions, and login simulation
                </p>
              </div>

              {/* Search & Filter Controls */}
              <div className="flex items-center space-x-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-stone-500" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search shop, phone..."
                    className="pl-8 pr-3 py-1.5 rounded-xl bg-stone-950 border border-stone-700 text-xs text-stone-100 placeholder-stone-500 focus:outline-hidden focus:border-amber-400"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="py-1.5 px-2.5 rounded-xl bg-stone-950 border border-stone-700 text-xs text-stone-200 font-bold focus:outline-hidden"
                >
                  <option value="all">All Statuses</option>
                  <option value="active_paid">Active Paid</option>
                  <option value="trial">Trial</option>
                  <option value="pending_verification">Pending Review</option>
                  <option value="expired_locked">Expired / Locked</option>
                </select>
              </div>
            </div>

            {/* Desktop / Tablet Tenants Directory Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[10px] uppercase font-black text-stone-400 bg-stone-950/60 border-b border-stone-800">
                  <tr>
                    <th className="py-2.5 px-3">Boutique</th>
                    <th className="py-2.5 px-3">Owner / Phone</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Expiry</th>
                    <th className="py-2.5 px-3 text-center">Plan Tier</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/80 text-stone-200">
                  {filteredTenants.map((t) => {
                    const isPaid = t.status === 'active_paid';
                    const isTrial = t.status === 'trial';
                    const isPending = t.status === 'pending_verification';
                    const isExpired = t.status === 'expired_locked';

                    return (
                      <tr key={t.phone} className="hover:bg-stone-800/30">
                        <td className="py-3 px-3">
                          <span className="font-extrabold text-white block">{t.shopName}</span>
                          <span className="text-[10px] text-stone-500">PIN: {t.pin || '1234'}</span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="block font-medium">{t.ownerName}</span>
                          <span className="font-mono text-amber-300 text-[11px] font-bold">{t.phone}</span>
                        </td>
                        <td className="py-3 px-3">
                          {isPaid && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-950 text-emerald-300 border border-emerald-800">
                              🟢 Active Paid
                            </span>
                          )}
                          {isTrial && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-950 text-amber-300 border border-amber-800">
                              ⏳ Trial
                            </span>
                          )}
                          {isPending && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-950 text-purple-300 border border-purple-800">
                              🟣 Pending
                            </span>
                          )}
                          {isExpired && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-950 text-red-300 border border-red-800">
                              🔒 Expired
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px]">
                          {isPaid && t.subscriptionEndsAt
                            ? new Date(t.subscriptionEndsAt).toLocaleDateString()
                            : isTrial && t.trialEndsAt
                            ? new Date(t.trialEndsAt).toLocaleDateString()
                            : 'Lapsed'}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-md bg-stone-800 border border-stone-700 text-[10px] font-bold text-stone-300">
                            {t.plan_tier || t.planTier || 'trial'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end space-x-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                playSuccessChime();
                                adminAdjustSubscription(t.phone, 30);
                              }}
                              className="py-1 px-2 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 font-bold text-[11px] border border-emerald-800"
                              title="+30 Days Access"
                            >
                              +30d
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                playTapSound();
                                setAdjustModalTenant(t);
                                setAdjustDaysInput(30);
                              }}
                              className="py-1 px-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-[11px] border border-stone-700"
                              title="Custom Adjust"
                            >
                              Adjust
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                playWarningSound();
                                adminToggleBlockTenant(t.phone);
                              }}
                              className={`py-1 px-2 rounded-lg font-bold text-[11px] border ${
                                t.isBlocked
                                  ? 'bg-amber-950 text-amber-300 border-amber-800'
                                  : 'bg-red-950 text-red-300 border-red-800'
                              }`}
                            >
                              {t.isBlocked ? 'Unblock' : 'Block'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {/* ============================================================ */}
      {/* MODALS & OVERLAYS                                            */}
      {/* ============================================================ */}

      {/* 1. Zoom Payment Slip Modal */}
      {previewScreenshot && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-stone-900 rounded-3xl max-w-lg w-full p-4 border border-stone-800 space-y-3">
            <div className="flex justify-between items-center pb-2 border-b border-stone-800">
              <span className="font-extrabold text-xs text-white">
                Telebirr Payment Slip Screenshot
              </span>
              <button
                type="button"
                onClick={() => setPreviewScreenshot(null)}
                className="w-7 h-7 rounded-full bg-stone-800 hover:bg-stone-700 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewScreenshot}
              alt="Telebirr full screenshot"
              className="w-full max-h-[70vh] object-contain rounded-xl bg-black"
            />
          </div>
        </div>
      )}

      {/* 2. Approve Payment Modal */}
      {approvalModalTenant && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-stone-900 rounded-3xl max-w-sm w-full p-5 border border-emerald-800/80 space-y-4">
            <div className="flex items-center space-x-2 text-emerald-400">
              <CheckCircle2 className="w-6 h-6" />
              <h3 className="font-extrabold text-sm text-white">Approve & Activate Subscription</h3>
            </div>
            <div className="p-3 rounded-xl bg-stone-950 border border-stone-800 text-xs space-y-1">
              <p>Shop: <strong className="text-white">{approvalModalTenant.shopName}</strong></p>
              <p>Phone: <strong className="text-amber-300 font-mono">{approvalModalTenant.phone}</strong></p>
              <p>Plan: <strong className="text-sky-300">{approvalModalTenant.pendingPayment?.planName || '1 Month'} ({approvalModalTenant.pendingPayment?.planDays || 30} Days)</strong></p>
              <p>Amount: <strong className="text-emerald-400">{approvalModalTenant.pendingPayment?.amount} ETB</strong></p>
              <p>TxID: <strong className="text-amber-300 font-mono">{approvalModalTenant.pendingPayment?.txId}</strong></p>
            </div>
            <div className="flex items-center space-x-2 pt-1">
              <button
                type="button"
                onClick={() => setApprovalModalTenant(null)}
                className="flex-1 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold active-press"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleConfirmApproval(false)}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-stone-950 text-xs font-black active-press shadow-md shadow-emerald-600/20"
              >
                Activate Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Post-Approval Telegram Share Confirmation Modal */}
      {approvedTelegramShareUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-stone-900 rounded-3xl max-w-sm w-full p-5 border border-sky-800 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-sky-500 text-white flex items-center justify-center mx-auto shadow-md">
              <Send className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-sm text-white">
              Subscription Successfully Activated!
            </h3>
            <p className="text-xs text-stone-300">
              Dispatched tier capabilities to merchant. Send the pre-filled celebratory confirmation on Telegram:
            </p>
            <div className="space-y-2 pt-2">
              <a
                href={approvedTelegramShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  playTapSound();
                  setApprovedTelegramShareUrl(null);
                }}
                className="w-full py-3 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-xs shadow-md shadow-sky-500/20 active-press transition flex items-center justify-center space-x-2"
              >
                <Send className="w-4 h-4" />
                <span>Open Telegram & Send Confirmation</span>
              </a>
              <button
                type="button"
                onClick={() => setApprovedTelegramShareUrl(null)}
                className="w-full py-2 px-3 text-stone-400 hover:text-white text-xs"
              >
                Done / Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Reject Payment Modal */}
      {rejectionModalTenant && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-stone-900 rounded-3xl max-w-sm w-full p-5 border border-red-800/80 space-y-4">
            <div className="flex items-center space-x-2 text-red-400">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-extrabold text-sm text-white">Reject Telebirr Submission</h3>
            </div>
            <div className="space-y-2 text-xs">
              <label className="block text-stone-300 font-bold">Select Rejection Reason:</label>
              <select
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-700 text-white text-xs focus:outline-hidden"
              >
                <option value="Transaction ID not found in Telebirr statement">
                  Transaction ID not found in Telebirr statement
                </option>
                <option value="Payment amount does not match selected plan">
                  Payment amount does not match selected plan
                </option>
                <option value="Attached receipt screenshot is unreadable or forged">
                  Attached receipt screenshot is unreadable or forged
                </option>
                <option value="Duplicate transaction ID already used by another shop">
                  Duplicate transaction ID already used by another shop
                </option>
              </select>
            </div>
            <div className="flex items-center space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectionModalTenant(null)}
                className="flex-1 py-2.5 rounded-xl bg-stone-800 text-stone-300 text-xs font-bold active-press"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRejection}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black active-press shadow-md shadow-red-600/20"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Custom Duration Adjustment Modal */}
      {adjustModalTenant && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-stone-900 rounded-3xl max-w-sm w-full p-5 border border-amber-500/50 space-y-4">
            <div className="flex items-center space-x-2 text-amber-400">
              <SlidersHorizontal className="w-5 h-5" />
              <h3 className="font-extrabold text-sm text-white">
                Adjust Subscription Duration
              </h3>
            </div>
            <div className="p-3 rounded-xl bg-stone-950 border border-stone-800 text-xs space-y-1">
              <p>Shop: <strong className="text-white">{adjustModalTenant.shopName}</strong></p>
              <p>Phone: <strong className="text-amber-300 font-mono">{adjustModalTenant.phone}</strong></p>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-300 mb-1">
                Days to Add (+) or Deduct (-):
              </label>
              <input
                type="number"
                value={adjustDaysInput}
                onChange={(e) => setAdjustDaysInput(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-700 text-white font-mono text-sm focus:outline-hidden focus:border-amber-400"
              />
            </div>
            <div className="flex items-center space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustModalTenant(null)}
                className="flex-1 py-2.5 rounded-xl bg-stone-800 text-stone-300 text-xs font-bold active-press"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  adminAdjustSubscription(adjustModalTenant.phone, adjustDaysInput);
                  setAdjustModalTenant(null);
                  playSuccessChime();
                }}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 text-xs font-black active-press shadow-md shadow-amber-500/20"
              >
                Apply Duration
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Supabase DB Settings & Schema Modal */}
      {sqlModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-stone-900 rounded-3xl max-w-2xl w-full p-6 border border-emerald-800/80 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center pb-2 border-b border-stone-800">
              <div className="flex items-center space-x-2 text-emerald-400">
                <Database className="w-5 h-5" />
                <h3 className="font-extrabold text-sm text-white">
                  Supabase PostgreSQL Schema & Realtime Status
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSqlModalOpen(false)}
                className="w-7 h-7 rounded-full bg-stone-800 hover:bg-stone-700 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* DB Status */}
            <div className="p-3 bg-stone-950 rounded-xl border border-stone-800 text-xs flex items-center justify-between">
              <div>
                <span className="text-stone-400 font-medium">Supabase Host:</span>{' '}
                <strong className="text-white font-mono">{SUPABASE_URL}</strong>
              </div>
              <div>
                {dbPingInfo?.ok ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold">
                    🟢 Connected ({dbPingInfo.latency}ms)
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-800 font-bold">
                    ⚪ Local-First Fallback
                  </span>
                )}
              </div>
            </div>

            {/* SQL Box */}
            <div className="flex-1 overflow-hidden flex flex-col space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-stone-300">Administrative SQL Migration:</span>
                <button
                  type="button"
                  onClick={handleCopySqlSchema}
                  className="py-1 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-black text-xs flex items-center space-x-1 active-press"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedSql ? 'Copied to Clipboard!' : 'Copy SQL Schema'}</span>
                </button>
              </div>
              <textarea
                readOnly
                value={SUPABASE_SQL_SCHEMA}
                className="w-full flex-1 p-3 rounded-xl bg-stone-950 border border-stone-800 font-mono text-[11px] text-emerald-300/90 h-64 focus:outline-hidden"
              />
            </div>

            <div className="pt-2 border-t border-stone-800 flex justify-between items-center">
              <a
                href={SUPABASE_SQL_EDITOR_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-emerald-400 hover:underline flex items-center space-x-1"
              >
                <span>Open Supabase SQL Editor</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setSqlModalOpen(false)}
                className="py-2 px-4 rounded-xl bg-stone-800 hover:bg-stone-700 text-white font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
