import React, { useState, useEffect, useMemo } from 'react';
import {
  useTenant,
  MASTER_ADMIN_PASSCODE,
  MASTER_TELEBIRR_ACCOUNT
} from '../context/TenantContext';
import { supabaseSync } from '../utils/supabaseSync';
import { supabase, SUPABASE_URL } from '../utils/supabaseClient';
import { SUPABASE_SQL_SCHEMA, SUPABASE_SQL_EDITOR_URL } from '../utils/supabaseSchema';
import { getRecentSecurityLogs } from '../utils/auditLogger';
import { getApiUrl } from '../utils/platformBridge';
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
  TrendingUp,
  KeyRound,
  ArrowLeft,
  Database,
  Copy,
  Send,
  Megaphone,
  Phone,
  ShieldAlert,
  Sliders,
  Plus,
  Cpu,
  ArrowRightLeft,
  BarChart3,
  Mail
} from 'lucide-react';
import { formatETB } from '../utils/constants';
import { playTapSound, playSuccessChime, playWarningSound } from '../utils/sound';
import confetti from 'canvas-confetti';
import { AdminDevicesTab } from './admin/AdminDevicesTab';
import {
  DynamicPricingManager,
  AdminRevenueAnalyticsTab,
  AdminSecurityEventsTab
} from './admin/AdminPricingAndAnalyticsTab';

export default function StealthAdminConsole() {
  const {
    tenants,
    isMasterAdminAuthenticated,
    superAdminSession,
    devicesRegistry = [],
    licensesRegistry = [],
    deviceTransfers = [],
    securityAuditLogs = [],
    subscriptionPricing = [],
    refreshAdminDashboardData,
    adminLogin,
    adminLogout,
    adminVerifyAndExtendDeviceLicense,
    adminExtendDevice,
    adminRevokeDevice,
    adminTransferDeviceLicense,
    adminUpdateSubscriptionPricing,
    adminRejectPayment,
    adminAdjustSubscription,
    adminExtendSubscription,
    adminExtendTrial,
    adminWipeTenantData,
    adminResetTenantDemo,
    adminCreateTenant,
    adminDeleteTenant,
    adminToggleBlockTenant,
    switchTenant,
    closeStealthAdmin,
    paymentSubmissions = [],
    systemAnnouncements = [],
    createAnnouncement,
    toggleAnnouncementActive,
    deleteAnnouncement,
    getTelegramRenewalReminderUrl
  } = useTenant();

  // 8 Super Admin Tabs:
  // 'payments' | 'businesses' | 'devices' | 'trials' | 'transfers' | 'pricing' | 'revenue' | 'security'
  const [activeAdminTab, setActiveAdminTab] = useState('payments');

  // Dual-Factor Auth Form State (Supabase is_super_admin JWT + Master Passcode)
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [bootstrapLoading, setBootstrapLoading] = useState(false);
  const [showSqlPromoteHelp, setShowSqlPromoteHelp] = useState(false);
  const [vaultPasscodeOnly, setVaultPasscodeOnly] = useState('');
  const [createBoutiqueOpen, setCreateBoutiqueOpen] = useState(false);
  const [createBoutiqueForm, setCreateBoutiqueForm] = useState({
    shopName: '',
    ownerName: '',
    phone: '',
    pin: '1234',
    status: 'active_paid',
    planTier: '1_month',
    durationDays: 30
  });

  // Filters & Modals
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [previewScreenshot, setPreviewScreenshot] = useState(null);
  const [rejectionTarget, setRejectionTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('Transaction ID not found in Telebirr statement');
  const [adjustModalTenant, setAdjustModalTenant] = useState(null);
  const [adjustDaysInput, setAdjustDaysInput] = useState(30);
  const [sqlModalOpen, setSqlModalOpen] = useState(false);
  const [broadcastModalOpen, setBroadcastModalOpen] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [dbPingInfo, setDbPingInfo] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [actionBanner, setActionBanner] = useState(null);

  // New Announcement Form State
  const [newAnnAm, setNewAnnAm] = useState('');
  const [newAnnEn, setNewAnnEn] = useState('');
  const [newAnnActive, setNewAnnActive] = useState(true);

  // Quick Manual Transfer State inside Transfers tab
  const [manualTransferForm, setManualTransferForm] = useState({
    phone: '',
    fromDeviceId: '',
    toDeviceId: '',
    reason: 'Owner hardware replacement'
  });

  const [clientAuditEvents, setClientAuditEvents] = useState([]);

  useEffect(() => {
    let active = true;
    Promise.resolve(getRecentSecurityLogs())
      .then((rows) => {
        if (active && Array.isArray(rows)) setClientAuditEvents(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeAdminTab]);

  // Merge server/context securityAuditLogs with client auditLogger events
  const combinedSecurityLogs = useMemo(() => {
    const mappedClient = (Array.isArray(clientAuditEvents) ? clientAuditEvents : []).map((ev, i) => ({
      id: ev.id || `cli_${i}`,
      event_type: ev.event_type || ev.type || 'CLIENT_EVENT',
      severity: ev.severity || (String(ev.event_type || ev.type || '').includes('TAMPER') ? 'critical' : 'warning'),
      tenant_phone: ev.tenant_phone || ev.tenantPhone || null,
      device_id: ev.device_id || ev.deviceId || null,
      details: ev.details || ev,
      created_at: ev.timestamp || new Date().toISOString()
    }));
    const merged = [...securityAuditLogs, ...mappedClient];
    merged.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    return merged;
  }, [securityAuditLogs, clientAuditEvents]);

  useEffect(() => {
    if (isMasterAdminAuthenticated && refreshAdminDashboardData) {
      refreshAdminDashboardData();
    }
  }, [isMasterAdminAuthenticated]);

  const handleDualFactorLogin = async (e) => {
    e.preventDefault();
    playTapSound();
    setAuthError('');
    setAuthSuccess('');
    setAuthLoading(true);
    try {
      const res = await Promise.resolve(
        adminLogin({
          email: adminEmail,
          password: adminPassword,
          passcode
        })
      );
      if (!res?.success) {
        setAuthError(res?.message || 'Super Admin verification failed.');
        playWarningSound();
      } else {
        setPasscode('');
        setAdminPassword('');
        playSuccessChime();
      }
    } catch (err) {
      setAuthError(err?.message || 'Authentication request failed. Check connection and try again.');
      playWarningSound();
    } finally {
      setAuthLoading(false);
    }
  };

  const handleBootstrapSuperAdmin = async () => {
    playTapSound();
    setAuthError('');
    setAuthSuccess('');
    if (!adminEmail.trim() || !adminPassword || !passcode.trim()) {
      setAuthError('Fill in Email, Password (8+ chars), and Master Passcode above first.');
      playWarningSound();
      return;
    }
    setBootstrapLoading(true);
    try {
      const res = await fetch(getApiUrl('/api/admin-bootstrap'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-passcode': passcode.trim()
        },
        body: JSON.stringify({
          email: adminEmail.trim(),
          password: adminPassword,
          passcode: passcode.trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        setAuthError(data.error || 'Could not bootstrap Super Admin account.');
        playWarningSound();
        return;
      }
      setAuthSuccess(`Confirmed Super Admin "${adminEmail.trim()}" created! Click "Authenticate Super Admin" now.`);
      playSuccessChime();
    } catch (err) {
      setAuthError(err?.message || 'Network error calling /api/admin-bootstrap.');
      playWarningSound();
    } finally {
      setBootstrapLoading(false);
    }
  };

  const handlePingDb = async () => {
    const res = await supabaseSync.pingSupabase();
    setDbPingInfo(res);
  };

  const handleCopySqlSchema = () => {
    try {
      navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 3000);
    } catch {}
  };

  // --- AUTH GATE (Protected Dual-Factor Super Admin Screen) ---
  if (!isMasterAdminAuthenticated) {
    return (
      <div className="min-h-screen safe-top bg-stone-950 flex flex-col items-center justify-center p-4 text-stone-100">
        <div className="w-full max-w-md bg-stone-900 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-black text-white">Protected Super Admin Console</h1>
            <p className="text-xs text-stone-400">
              Requires Supabase <code className="text-amber-300 font-mono">is_super_admin</code> JWT claim + Master Security Passcode.
            </p>
          </div>

          <form onSubmit={handleDualFactorLogin} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-bold text-stone-300 mb-1">Super Admin Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-stone-500 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@boutiquepos.pro.et"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-stone-300 mb-1">Supabase Auth Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-500 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter Supabase account password"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-stone-300 mb-1">Master Security Passcode</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-stone-500 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Secondary admin vault key"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            {authSuccess && (
              <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs font-bold flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>{authSuccess}</span>
              </div>
            )}

            {authError && (
              <div className="p-3 rounded-xl bg-red-950/70 border border-red-800 text-red-300 text-xs font-bold flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-stone-950 font-black text-sm shadow-lg shadow-amber-500/20 active-press transition"
            >
              {authLoading ? 'Verifying JWT & Passcode...' : 'Authenticate Super Admin'}
            </button>
          </form>

          {/* First-time Super Admin Setup, One-Time Bootstrap & Emergency Passcode */}
          <div className="border-t border-stone-800 pt-3 space-y-2.5">
            <button
              type="button"
              onClick={() => setShowSqlPromoteHelp(!showSqlPromoteHelp)}
              className="w-full text-[11px] text-amber-400 hover:text-amber-300 font-bold text-center"
            >
              {showSqlPromoteHelp ? 'Hide First-Time Super Admin Setup' : 'First-time setup or locked out? Create / Promote Super Admin'}
            </button>
            {showSqlPromoteHelp && (
              <div className="mt-2 p-3 rounded-xl bg-stone-950 border border-stone-800 text-[10px] font-mono text-emerald-300 space-y-2.5">
                <div className="font-sans space-y-1.5 pb-2 border-b border-stone-800">
                  <div className="text-amber-300 font-bold">
                    1-Click First Super Admin Provision (only works when 0 admins exist):
                  </div>
                  <p className="text-[11px] text-stone-400 leading-snug">
                    Enter your desired Email, Password (8+ chars), and Master Passcode in the 3 fields above, then click below to create & confirm your <code className="text-emerald-300">is_super_admin</code> user in Supabase automatically:
                  </p>
                  <button
                    type="button"
                    disabled={bootstrapLoading}
                    onClick={handleBootstrapSuperAdmin}
                    className="w-full py-2 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-stone-950 font-black text-xs transition"
                  >
                    {bootstrapLoading ? 'Creating Super Admin...' : 'Create First Super Admin Account'}
                  </button>
                </div>

                <div className="flex items-center justify-between font-sans">
                  <span className="text-stone-300 font-bold">
                    Or Run Promote & Confirm SQL in Supabase:
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySqlSchema}
                    className="px-2 py-1 rounded-lg bg-emerald-600 text-stone-950 font-black flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedSql ? 'Copied Full SQL!' : 'Copy All-Create SQL'}</span>
                  </button>
                </div>
                <pre className="whitespace-pre-wrap break-all text-emerald-300/90">
{`UPDATE auth.users
SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"is_super_admin": true}'::jsonb,
    email_confirmed_at = COALESCE(email_confirmed_at, NOW())
WHERE email = '${adminEmail.trim() || 'your-admin@email.com'}';`}
                </pre>
                <a
                  href={SUPABASE_SQL_EDITOR_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-amber-300 hover:underline font-sans font-bold"
                >
                  <span>Open Supabase SQL Editor</span>
                  <ExternalLink className="w-3 h-3" />
                </a>

                <div className="pt-2 border-t border-stone-800 font-sans space-y-1.5">
                  <div className="text-stone-400 font-bold">
                    Offline / Emergency Vault Unlock (Passcode Only):
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      value={vaultPasscodeOnly}
                      onChange={(e) => setVaultPasscodeOnly(e.target.value)}
                      placeholder="Enter Master Passcode"
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-white font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setAuthError('');
                        const res = adminLogin(vaultPasscodeOnly);
                        if (!res?.success) {
                          setAuthError(res?.message || 'Invalid Master Passcode.');
                          playWarningSound();
                        } else {
                          setVaultPasscodeOnly('');
                          playSuccessChime();
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-300 font-black text-xs border border-stone-700"
                    >
                      Unlock Vault
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={closeStealthAdmin}
            className="w-full py-2 text-xs text-stone-400 hover:text-white flex items-center justify-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Boutique Counter</span>
          </button>
        </div>
      </div>
    );
  }

  // --- Computed Metrics ---
  const pendingSubmissions = paymentSubmissions.filter((s) => s.status === 'pending');
  const nowMs = Date.now();
  const txCountMap = {};
  paymentSubmissions.forEach((s) => {
    if (s.telebirr_tx_id) txCountMap[s.telebirr_tx_id] = (txCountMap[s.telebirr_tx_id] || 0) + 1;
  });

  const activeDevicesCount = devicesRegistry.filter((d) => d.status === 'active').length;
  const trialTenants = tenants.filter((t) => t.status === 'trial');
  const paidTenantsCount = tenants.filter((t) => t.status === 'active_paid').length;
  const conversionRate = tenants.length > 0 ? (paidTenantsCount / tenants.length) * 100 : 0;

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

  const handleVerifyAndExtend = async (sub) => {
    playTapSound();
    const res = await adminVerifyAndExtendDeviceLicense({
      submissionId: sub.id,
      phone: sub.phone,
      deviceId: sub.device_id || devicesRegistry.find((d) => d.tenant_phone === sub.phone)?.device_id || null,
      planId: sub.selected_plan || '1_month',
      customDays: sub.plan_days || null,
      wipeDemoData: false
    });
    if (res?.success) {
      playSuccessChime();
      setActionBanner(
        `Verified ${sub.telebirr_tx_id} & extended ${sub.shop_name} (${sub.plan_name || 'Plan'})${
          res.license ? ' — Fresh ES256 signed license issued!' : ''
        }`
      );
      try {
        confetti({ particleCount: 45, spread: 70, origin: { y: 0.55 } });
      } catch {}
    }
  };

  const handleConfirmReject = () => {
    if (!rejectionTarget) return;
    adminRejectPayment(rejectionTarget.phone, rejectionReason, rejectionTarget.id);
    setRejectionTarget(null);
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

  const adminTabs = [
    { id: 'payments', label: `Payments (${pendingSubmissions.length})`, icon: CreditCard },
    { id: 'businesses', label: `Businesses (${tenants.length})`, icon: Store },
    { id: 'devices', label: `Devices (${devicesRegistry.length})`, icon: Cpu },
    { id: 'trials', label: `Trials (${trialTenants.length})`, icon: Clock },
    { id: 'transfers', label: `Transfers (${deviceTransfers.length})`, icon: ArrowRightLeft },
    { id: 'pricing', label: 'Pricing', icon: Sliders },
    { id: 'revenue', label: 'Revenue', icon: BarChart3 },
    { id: 'security', label: `Security (${combinedSecurityLogs.filter((l) => l.severity === 'critical').length})`, icon: ShieldAlert }
  ];

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col font-sans">
      {/* Sticky Super Admin Header */}
      <header className="sticky top-0 z-40 safe-top bg-stone-900/95 backdrop-blur-md border-b border-stone-800 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center font-black shadow-md">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-sm text-white">BoutiquePOS Super Admin</span>
                <span className="text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30">
                  {superAdminSession?.email || 'is_super_admin'}
                </span>
              </div>
              <p className="text-[11px] text-stone-400">
                ECDSA License Authority • Dynamic Pricing • RLS Security Console
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={async () => {
                setIsRefreshing(true);
                await refreshAdminDashboardData();
                setIsRefreshing(false);
              }}
              className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs border border-stone-700 flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync</span>
            </button>
            <button
              type="button"
              onClick={() => setBroadcastModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold text-xs border border-stone-700 flex items-center gap-1.5"
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Broadcast</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSqlModalOpen(true);
                handlePingDb();
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-emerald-300 font-bold text-xs border border-emerald-800 flex items-center gap-1.5"
            >
              <Database className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">SQL Schema</span>
            </button>
            <button
              type="button"
              onClick={closeStealthAdmin}
              className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold text-xs border border-stone-700 flex items-center gap-1.5"
            >
              <Store className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Counter</span>
            </button>
            <button
              type="button"
              onClick={adminLogout}
              className="px-3 py-1.5 rounded-xl bg-red-950 hover:bg-red-900 text-red-300 font-bold text-xs border border-red-800/60"
            >
              Lock Vault
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-3.5">
            <div className="text-xs text-stone-400 font-semibold flex justify-between">
              <span>Pending Telebirr Queue</span>
              <CreditCard className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-black text-amber-300 mt-1">{pendingSubmissions.length}</div>
          </div>
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-3.5">
            <div className="text-xs text-stone-400 font-semibold flex justify-between">
              <span>Active Licensed Devices</span>
              <Cpu className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-emerald-400 mt-1">{activeDevicesCount}</div>
          </div>
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-3.5">
            <div className="text-xs text-stone-400 font-semibold flex justify-between">
              <span>7-Day Trial Boutiques</span>
              <Clock className="w-4 h-4 text-sky-400" />
            </div>
            <div className="text-2xl font-black text-sky-300 mt-1">{trialTenants.length}</div>
          </div>
          <div className="bg-stone-900 border border-stone-800 rounded-2xl p-3.5">
            <div className="text-xs text-stone-400 font-semibold flex justify-between">
              <span>Trial Conversion</span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-white mt-1">{conversionRate.toFixed(1)}%</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-stone-800 pb-3">
          {adminTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeAdminTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setActiveAdminTab(tab.id);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                  active
                    ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-md'
                    : 'bg-stone-900 text-stone-300 border-stone-800 hover:border-stone-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {actionBanner && (
          <div className="p-3.5 rounded-2xl bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs font-bold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              {actionBanner}
            </span>
            <button type="button" onClick={() => setActionBanner(null)} className="text-emerald-300">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* TAB 1: PAYMENTS & RENEWALS QUEUE */}
        {activeAdminTab === 'payments' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-black text-white">Telebirr Payments & Renewals Queue</h2>
              <p className="text-xs text-stone-400">
                Verify Telebirr recipient transfers to {MASTER_TELEBIRR_ACCOUNT.displayName} (500 / 1,200 / 2,100 / 3,600 / 6,000 ETB) and issue signed device licenses.
              </p>
            </div>

            {pendingSubmissions.length === 0 ? (
              <div className="p-8 rounded-2xl bg-stone-900 border border-stone-800 text-center text-stone-400 text-xs">
                All Telebirr submissions have been processed.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingSubmissions.map((sub) => {
                  const isDup = (txCountMap[sub.telebirr_tx_id] || 0) > 1;
                  return (
                    <div
                      key={sub.id}
                      className="p-4 rounded-2xl bg-stone-900 border border-stone-800 space-y-3"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <div className="font-black text-sm text-white">{sub.shop_name}</div>
                          <div className="text-xs text-stone-400 font-mono">
                            {sub.phone} {sub.device_id ? `• Device: ${sub.device_id}` : ''}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-base font-black text-amber-300">{formatETB(sub.amount_etb)}</div>
                          <div className="text-[11px] text-stone-400">{sub.plan_name || sub.selected_plan}</div>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between text-xs">
                        <div>
                          <span className="text-stone-400">Telebirr TX ID: </span>
                          <span className="font-mono font-black text-emerald-300">{sub.telebirr_tx_id}</span>
                        </div>
                        {isDup && (
                          <span className="px-2 py-0.5 rounded-full bg-red-950 text-red-300 border border-red-800 text-[10px] font-black">
                            DUPLICATE TX WARNING
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleVerifyAndExtend(sub)}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-stone-950 font-black text-xs flex items-center justify-center gap-1.5"
                        >
                          <Check className="w-4 h-4" />
                          <span>Verify & Extend License</span>
                        </button>
                        {sub.receipt_image && (
                          <button
                            type="button"
                            onClick={() => setPreviewScreenshot(sub.receipt_image)}
                            className="py-2.5 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Receipt</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setRejectionTarget(sub)}
                          className="py-2.5 px-3 rounded-xl bg-red-950 hover:bg-red-900 text-red-300 border border-red-800/70 font-bold text-xs"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: BUSINESSES DIRECTORY */}
        {activeAdminTab === 'businesses' && (
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-white">Registered Boutiques Directory</h2>
                <p className="text-xs text-stone-400">
                  Manage store status, subscription expirations, demo data wipes, and owner contact details.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCreateBoutiqueOpen(true)}
                  className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs flex items-center gap-1.5 shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Boutique</span>
                </button>
                <div className="relative">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search shop, owner, phone..."
                    className="pl-9 pr-3 py-2 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white"
                >
                  <option value="all">All Statuses</option>
                  <option value="active_paid">Active Paid</option>
                  <option value="trial">7-Day Trial</option>
                  <option value="expired_locked">Expired Locked</option>
                </select>
              </div>
            </div>

            <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-950 text-stone-400 uppercase text-[10px] border-b border-stone-800">
                  <tr>
                    <th className="py-3 px-4">Boutique</th>
                    <th className="py-3 px-4">Owner & Phone</th>
                    <th className="py-3 px-4">Tier & Status</th>
                    <th className="py-3 px-4">Expires</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800">
                  {filteredTenants.map((t) => {
                    const expDate = t.status === 'active_paid' ? t.subscriptionEndsAt : t.trialEndsAt;
                    return (
                      <tr key={t.phone} className="hover:bg-stone-800/30">
                        <td className="py-3 px-4">
                          <div className="font-bold text-white">{t.shopName}</div>
                          {t.isBlocked && (
                            <span className="text-[10px] text-red-400 font-black">BLOCKED BY ADMIN</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-stone-200 font-medium">{t.ownerName}</div>
                          <div className="font-mono text-stone-400">{t.phone}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-stone-800 text-amber-300 border border-stone-700">
                            {t.status}
                          </span>
                          <div className="text-[11px] text-stone-400 mt-1">
                            {t.activePlanName || t.planTier || 'trial'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-stone-300 font-mono text-[11px]">
                          {expDate ? new Date(expDate).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => adminExtendSubscription(t.phone, 30)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold"
                          >
                            +30d
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustModalTenant(t);
                              setAdjustDaysInput(30);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-stone-800 text-stone-200 border border-stone-700 font-bold"
                          >
                            Adjust
                          </button>
                          <button
                            type="button"
                            onClick={() => adminToggleBlockTenant(t.phone)}
                            className="px-2.5 py-1 rounded-lg bg-amber-950 text-amber-300 border border-amber-800 font-bold"
                          >
                            {t.isBlocked ? 'Unblock' : 'Block'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              switchTenant(t.phone);
                              closeStealthAdmin();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-sky-950 text-sky-300 border border-sky-800 font-bold"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => adminDeleteTenant(t.phone)}
                            className="px-2 py-1 rounded-lg bg-red-950 text-red-300 border border-red-800"
                            title="Delete Tenant"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: REGISTERED DEVICES & LICENSES */}
        {activeAdminTab === 'devices' && (
          <AdminDevicesTab
            devicesRegistry={devicesRegistry}
            licensesRegistry={licensesRegistry}
            onExtendDevice={adminExtendDevice}
            onRevokeDevice={adminRevokeDevice}
            onTransferDevice={adminTransferDeviceLicense}
          />
        )}

        {/* TAB 4: TRIAL ACCOUNTS MONITOR */}
        {activeAdminTab === 'trials' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-white">7-Day Trial Accounts Monitor</h2>
                <p className="text-xs text-stone-400">
                  Conversion rate: <strong className="text-emerald-300">{conversionRate.toFixed(1)}%</strong> ({paidTenantsCount} converted to paid subscriptions).
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {trialTenants.length === 0 ? (
                <div className="col-span-full p-8 rounded-2xl bg-stone-900 border border-stone-800 text-center text-xs text-stone-400">
                  No active trial shops right now.
                </div>
              ) : (
                trialTenants.map((t) => {
                  const diffMs = t.trialEndsAt ? new Date(t.trialEndsAt).getTime() - nowMs : 0;
                  const daysLeft = Math.ceil(diffMs / 86400000);
                  const urgent = daysLeft <= 3;
                  return (
                    <div
                      key={t.phone}
                      className={`p-4 rounded-2xl bg-stone-900 border flex items-center justify-between gap-3 ${
                        urgent ? 'border-amber-500/50' : 'border-stone-800'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-white text-sm">{t.shopName}</div>
                        <div className="text-xs text-stone-400 font-mono">
                          {t.ownerName} • {t.phone}
                        </div>
                        <div className={`text-xs font-bold mt-1 ${urgent ? 'text-amber-400' : 'text-sky-300'}`}>
                          {daysLeft <= 0 ? 'Trial Expired' : `${daysLeft} day(s) remaining`}
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => adminExtendTrial(t.phone, 7)}
                          className="px-3 py-1.5 rounded-xl bg-sky-950 hover:bg-sky-900 text-sky-300 border border-sky-800 text-xs font-bold"
                        >
                          +7 Days Trial
                        </button>
                        <a
                          href={getTelegramRenewalReminderUrl(t, Math.max(0, daysLeft), true)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-xs font-bold text-center inline-flex items-center justify-center gap-1"
                        >
                          <Send className="w-3 h-3 text-sky-400" />
                          <span>Telegram Follow-Up</span>
                        </a>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 5: DEVICE TRANSFERS LOG */}
        {activeAdminTab === 'transfers' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-black text-white">Device Transfers Audit Trail</h2>
              <p className="text-xs text-stone-400">
                Complete history of owner-initiated and admin-assisted license transfers across physical terminals.
              </p>
            </div>

            {/* Quick Admin Transfer Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!manualTransferForm.phone || !manualTransferForm.fromDeviceId || !manualTransferForm.toDeviceId) return;
                await adminTransferDeviceLicense({
                  phone: manualTransferForm.phone,
                  fromDeviceId: manualTransferForm.fromDeviceId,
                  toDeviceId: manualTransferForm.toDeviceId,
                  reason: manualTransferForm.reason,
                  initiatedBy: 'super_admin'
                });
                setManualTransferForm({ phone: '', fromDeviceId: '', toDeviceId: '', reason: 'Owner hardware replacement' });
                setActionBanner('Device license transferred and source device revoked.');
              }}
              className="p-4 rounded-2xl bg-stone-900 border border-stone-800 grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs"
            >
              <input
                type="text"
                required
                placeholder="Shop Phone (e.g. 0911...)"
                value={manualTransferForm.phone}
                onChange={(e) => setManualTransferForm((p) => ({ ...p, phone: e.target.value }))}
                className="px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono"
              />
              <input
                type="text"
                required
                placeholder="Old Device ID"
                value={manualTransferForm.fromDeviceId}
                onChange={(e) => setManualTransferForm((p) => ({ ...p, fromDeviceId: e.target.value }))}
                className="px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono"
              />
              <input
                type="text"
                required
                placeholder="New Device ID"
                value={manualTransferForm.toDeviceId}
                onChange={(e) => setManualTransferForm((p) => ({ ...p, toDeviceId: e.target.value }))}
                className="px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono"
              />
              <input
                type="text"
                placeholder="Transfer Reason"
                value={manualTransferForm.reason}
                onChange={(e) => setManualTransferForm((p) => ({ ...p, reason: e.target.value }))}
                className="px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black"
              >
                Transfer License
              </button>
            </form>

            <div className="bg-stone-900 border border-stone-800 rounded-2xl divide-y divide-stone-800">
              {deviceTransfers.length === 0 ? (
                <div className="p-8 text-center text-xs text-stone-500">No device transfers recorded yet.</div>
              ) : (
                deviceTransfers.map((trf) => (
                  <div key={trf.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-mono font-bold text-white">
                        {trf.from_device_id} <span className="text-amber-400">→</span> {trf.to_device_id}
                      </div>
                      <div className="text-stone-400 mt-0.5">
                        Shop: <span className="font-mono text-stone-200">{trf.tenant_phone}</span> &bull; By:{' '}
                        <span className="uppercase font-bold text-emerald-300">{trf.initiated_by}</span> &bull; {trf.reason}
                      </div>
                    </div>
                    <div className="text-[11px] font-mono text-stone-500">
                      {trf.created_at ? new Date(trf.created_at).toLocaleString() : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 6: DYNAMIC SUBSCRIPTION PRICING */}
        {activeAdminTab === 'pricing' && (
          <DynamicPricingManager
            subscriptionPricing={subscriptionPricing}
            onSavePricing={adminUpdateSubscriptionPricing}
          />
        )}

        {/* TAB 7: REVENUE ANALYTICS */}
        {activeAdminTab === 'revenue' && (
          <AdminRevenueAnalyticsTab
            tenants={tenants}
            paymentSubmissions={paymentSubmissions}
            dynamicPricing={subscriptionPricing}
          />
        )}

        {/* TAB 8: SECURITY EVENTS FEED */}
        {activeAdminTab === 'security' && (
          <AdminSecurityEventsTab securityAuditLogs={combinedSecurityLogs} />
        )}
      </main>

      {/* Receipt Lightbox */}
      {previewScreenshot && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setPreviewScreenshot(null)}
        >
          <img
            src={previewScreenshot}
            alt="Telebirr Receipt"
            className="max-w-lg max-h-[85vh] rounded-2xl border border-stone-700"
          />
        </div>
      )}

      {/* Rejection Modal */}
      {rejectionTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-md w-full p-5 space-y-4">
            <h3 className="font-black text-sm text-white">Reject Payment ({rejectionTarget.telebirr_tx_id})</h3>
            <input
              type="text"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-xs text-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRejectionTarget(null)}
                className="flex-1 py-2 rounded-xl bg-stone-800 text-stone-300 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="flex-1 py-2 rounded-xl bg-red-600 text-white text-xs font-black"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Adjust Days Modal */}
      {adjustModalTenant && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-sm w-full p-5 space-y-4">
            <h3 className="font-black text-sm text-white">Adjust License Days: {adjustModalTenant.shopName}</h3>
            <input
              type="number"
              value={adjustDaysInput}
              onChange={(e) => setAdjustDaysInput(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-sm text-white font-mono"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAdjustModalTenant(null)}
                className="flex-1 py-2 rounded-xl bg-stone-800 text-stone-300 text-xs font-bold"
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
                className="flex-1 py-2 rounded-xl bg-amber-500 text-stone-950 text-xs font-black"
              >
                Apply Days
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Broadcast Modal */}
      {broadcastModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-lg w-full p-5 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-stone-800 pb-2">
              <h3 className="font-black text-sm text-white flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-amber-400" />
                <span>Platform Broadcast Announcements</span>
              </h3>
              <button type="button" onClick={() => setBroadcastModalOpen(false)}>
                <X className="w-4 h-4 text-stone-400" />
              </button>
            </div>
            <form onSubmit={handleCreateAnnouncement} className="space-y-2.5 text-xs">
              <input
                type="text"
                placeholder="English Announcement..."
                value={newAnnEn}
                onChange={(e) => setNewAnnEn(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white"
              />
              <input
                type="text"
                placeholder="Amharic Announcement..."
                value={newAnnAm}
                onChange={(e) => setNewAnnAm(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white"
              />
              <button type="submit" className="w-full py-2 rounded-xl bg-amber-500 text-stone-950 font-black">
                Publish Announcement
              </button>
            </form>
            <div className="space-y-2">
              {systemAnnouncements.map((a) => (
                <div key={a.id} className="p-2.5 rounded-xl bg-stone-950 border border-stone-800 text-xs flex justify-between items-center gap-2">
                  <div>
                    <div className="text-white font-bold">{a.message_en}</div>
                    <div className="text-stone-400">{a.message_am}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleAnnouncementActive(a.id)}
                      className="px-2 py-1 rounded-lg bg-stone-800 text-amber-300 font-bold"
                    >
                      {a.is_active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAnnouncement(a.id)}
                      className="px-2 py-1 rounded-lg bg-red-950 text-red-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Create Boutique Modal */}
      {createBoutiqueOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = adminCreateTenant(createBoutiqueForm);
              if (res?.success) {
                playSuccessChime();
                setActionBanner(`Created boutique "${createBoutiqueForm.shopName}" (${createBoutiqueForm.phone}).`);
                setCreateBoutiqueOpen(false);
                setCreateBoutiqueForm({
                  shopName: '',
                  ownerName: '',
                  phone: '',
                  pin: '1234',
                  status: 'active_paid',
                  planTier: '1_month',
                  durationDays: 30
                });
              } else {
                playWarningSound();
                setActionBanner(res?.message || 'Failed to create boutique.');
              }
            }}
            className="bg-stone-900 border border-stone-800 rounded-2xl max-w-md w-full p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <h3 className="font-black text-sm text-white flex items-center gap-2">
                <Store className="w-4 h-4 text-amber-400" />
                <span>Create New Boutique Account</span>
              </h3>
              <button type="button" onClick={() => setCreateBoutiqueOpen(false)} className="text-stone-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-bold text-stone-300 mb-1">Shop Name</label>
              <input
                type="text"
                required
                value={createBoutiqueForm.shopName}
                onChange={(e) => setCreateBoutiqueForm((p) => ({ ...p, shopName: e.target.value }))}
                placeholder="e.g. Hanna Kids Boutique"
                className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-stone-300 mb-1">Owner Name</label>
              <input
                type="text"
                required
                value={createBoutiqueForm.ownerName}
                onChange={(e) => setCreateBoutiqueForm((p) => ({ ...p, ownerName: e.target.value }))}
                placeholder="e.g. Hanna Tesfaye"
                className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-stone-300 mb-1">Phone Number</label>
                <input
                  type="text"
                  required
                  value={createBoutiqueForm.phone}
                  onChange={(e) => setCreateBoutiqueForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="0911..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-300 mb-1">Owner 4-Digit PIN</label>
                <input
                  type="text"
                  required
                  value={createBoutiqueForm.pin}
                  onChange={(e) => setCreateBoutiqueForm((p) => ({ ...p, pin: e.target.value }))}
                  placeholder="1234"
                  className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold text-stone-300 mb-1">Status</label>
                <select
                  value={createBoutiqueForm.status}
                  onChange={(e) => setCreateBoutiqueForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white"
                >
                  <option value="active_paid">Active Paid</option>
                  <option value="trial">7-Day Trial</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-stone-300 mb-1">Plan Tier</label>
                <select
                  value={createBoutiqueForm.planTier}
                  onChange={(e) => {
                    const tier = e.target.value;
                    const daysMap = { '1_month': 30, '3_months': 90, '6_months': 180, '1_year': 365, '2_years': 730 };
                    setCreateBoutiqueForm((p) => ({ ...p, planTier: tier, durationDays: daysMap[tier] || 30 }));
                  }}
                  className="w-full px-2.5 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white"
                >
                  <option value="1_month">1 Month</option>
                  <option value="3_months">3 Months</option>
                  <option value="6_months">6 Months</option>
                  <option value="1_year">1 Year</option>
                  <option value="2_years">2 Years</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-stone-300 mb-1">Days</label>
                <input
                  type="number"
                  min="1"
                  value={createBoutiqueForm.durationDays}
                  onChange={(e) => setCreateBoutiqueForm((p) => ({ ...p, durationDays: Number(e.target.value) }))}
                  className="w-full px-2.5 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateBoutiqueOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-stone-800 text-stone-300 font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black"
              >
                Create & Activate
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SQL Schema Modal */}
      {sqlModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-stone-900 rounded-3xl max-w-2xl w-full p-6 border border-emerald-800/80 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center pb-2 border-b border-stone-800">
              <div className="flex items-center space-x-2 text-emerald-400">
                <Database className="w-5 h-5" />
                <h3 className="font-extrabold text-sm text-white">Part 1 & Part 2 SQL Migration & RLS Status</h3>
              </div>
              <button type="button" onClick={() => setSqlModalOpen(false)} className="text-stone-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-stone-950 rounded-xl border border-stone-800 text-xs flex items-center justify-between">
              <span className="font-mono text-stone-300">{SUPABASE_URL}</span>
              <span className="font-bold text-emerald-300">
                {dbPingInfo?.ok ? `Connected (${dbPingInfo.latency}ms)` : 'Ready'}
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="font-bold text-stone-300">Hardened RLS + Licensing SQL:</span>
              <button
                type="button"
                onClick={handleCopySqlSchema}
                className="py-1 px-3 rounded-lg bg-emerald-600 text-stone-950 font-black text-xs flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedSql ? 'Copied!' : 'Copy SQL'}</span>
              </button>
            </div>
            <textarea
              readOnly
              value={SUPABASE_SQL_SCHEMA}
              className="w-full p-3 rounded-xl bg-stone-950 border border-stone-800 font-mono text-[11px] text-emerald-300/90 h-64"
            />
            <div className="flex justify-between items-center text-xs">
              <a
                href={SUPABASE_SQL_EDITOR_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 hover:underline flex items-center gap-1"
              >
                <span>Open Supabase SQL Editor</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setSqlModalOpen(false)}
                className="py-2 px-4 rounded-xl bg-stone-800 text-white font-bold"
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
