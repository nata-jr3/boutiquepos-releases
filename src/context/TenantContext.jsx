import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import { autoSave, autoLoad } from '../utils/storageEngine';
import { syncEngine } from '../utils/syncEngine';
import { supabaseSync } from '../utils/supabaseSync';
import {
  hasDeviceClaimedTrial,
  registerDeviceClaimedTrial,
  initMultiStoreFingerprint,
  getDeviceFingerprint,
  saveMultiStoreTrialStart,
  verifyDeviceTrialWithSupabase
} from '../utils/deviceFingerprint.js';
import { supabase } from '../utils/supabaseClient';
import {
  issueLicenseToken,
  getLicenseToken,
  recordOfflineActivity,
  clearTamperFlagOnline,
  verifySubscriptionAccess,
  getOrCreateDeviceId,
  saveSignedLicenseEnvelope,
  verifyStoredSignedLicenseOffline,
  activateDeviceWithServer,
  refreshLicenseWithServer,
  transferDeviceWithServer
} from '../utils/licenseManager';
import {
  flushOfflineSyncQueue,
  getPendingSyncCount,
  enqueueOfflineAction
} from '../utils/syncQueue';
import {
  getApiUrl
} from '../utils/platformBridge';
import {
  INITIAL_PRODUCTS,
  INITIAL_SUPPLIERS,
  INITIAL_TRANSACTIONS,
  INITIAL_EXPENSES,
  INITIAL_ADJUSTMENTS
} from '../utils/demoData';
import {
  SUBSCRIPTION_TIERS,
  getTierCapabilities,
  canAccessCustomReceiptBranding,
  getMaxDevicesAllowed,
  getMaxCashierAccounts,
  getBackupFrequency,
  getSupportTier,
  getVipSupportDetails
} from '../config/subscriptionTiers';

const TenantContext = createContext(null);

export const MASTER_ADMIN_PASSCODE = 'Admin@2026';
export const SUBSCRIPTION_MONTHLY_FEE_ETB = 500;

export const DEFAULT_DYNAMIC_PRICING_LIST = [
  {
    plan_tier: '1_month',
    label: '1 Month',
    duration_days: 30,
    duration_months: 1,
    price_etb: 500,
    effective_monthly_etb: 500,
    effective_monthly_label: '500 ETB/mo',
    badge: 'Starter Monthly',
    description: 'Flexible 30-day boutique access',
    is_active: true
  },
  {
    plan_tier: '3_months',
    label: '3 Months',
    duration_days: 90,
    duration_months: 3,
    price_etb: 1200,
    effective_monthly_etb: 400,
    effective_monthly_label: '400 ETB/mo',
    badge: 'Save 300 ETB (400 ETB/mo)',
    description: 'Quarterly retail package',
    is_active: true
  },
  {
    plan_tier: '6_months',
    label: '6 Months',
    duration_days: 180,
    duration_months: 6,
    price_etb: 2100,
    effective_monthly_etb: 350,
    effective_monthly_label: '350 ETB/mo',
    badge: 'RECOMMENDED • Save 900 ETB (350 ETB/mo)',
    description: 'Half-year seasonal package',
    is_active: true
  },
  {
    plan_tier: '1_year',
    label: '1 Year',
    duration_days: 365,
    duration_months: 12,
    price_etb: 3600,
    effective_monthly_etb: 300,
    effective_monthly_label: '300 ETB/mo',
    badge: 'Best Value • Save 2,400 ETB (300 ETB/mo)',
    description: 'Full annual retail license',
    is_active: true
  },
  {
    plan_tier: '2_years',
    label: '2 Years',
    duration_days: 730,
    duration_months: 24,
    price_etb: 6000,
    effective_monthly_etb: 250,
    effective_monthly_label: '250 ETB/mo',
    badge: 'Ultimate VIP • Save 6,000 ETB (250 ETB/mo)',
    description: 'Ultimate 2-Yr VIP + Bluetooth & USB Thermal Printer Support',
    is_active: true
  }
];

// Strict Telebirr Recipient Identity: 0904023737 - Natnael
export const MASTER_TELEBIRR_ACCOUNT = {
  name: 'Natnael',
  phone: '0904023737',
  displayName: '0904023737 - Natnael'
};

// Check if tenant has already claimed or bypassed the one-time welcome discount
export function hasTenantUsedWelcomeDiscount(tenant, paymentSubmissions = []) {
  if (!tenant) return false;
  if (tenant.has_used_first_month_discount || tenant.hasUsedFirstMonthDiscount) return true;
  if (tenant.status === 'active_paid' || Boolean(tenant.subscriptionEndsAt)) return true;
  if (Array.isArray(tenant.paymentHistory) && tenant.paymentHistory.length > 0) return true;

  if (Array.isArray(paymentSubmissions) && paymentSubmissions.length > 0) {
    const hasApproved = paymentSubmissions.some(
      (s) =>
        s.status === 'approved' &&
        ((tenant.id && s.tenant_id === tenant.id) || (tenant.phone && s.phone === tenant.phone))
    );
    if (hasApproved) return true;
  }
  return false;
}

// Flexible Multi-Duration Subscription Plans (Dynamically configurable via /admin)
export function getSubscriptionPlans(tenant, paymentSubmissions = [], dynamicPricing = []) {
  const pricingSource =
    Array.isArray(dynamicPricing) && dynamicPricing.length > 0
      ? dynamicPricing
      : DEFAULT_DYNAMIC_PRICING_LIST;

  const badgeColors = {
    '1_month': 'bg-stone-100 text-stone-700 border-stone-200',
    '3_months': 'bg-emerald-100 text-emerald-800 border-emerald-300',
    '6_months': 'bg-boutique-100 text-boutique-800 border-boutique-300',
    '1_year': 'bg-amber-100 text-amber-900 border-amber-300',
    '2_years': 'bg-purple-100 text-purple-900 border-purple-300'
  };

  return pricingSource
    .filter((row) => row.is_active !== false)
    .sort((a, b) => Number(a.duration_days || 0) - Number(b.duration_days || 0))
    .map((row) => {
      const months = Math.max(1, Number(row.duration_months) || 1);
      const price = Number(row.price_etb) || 500;
      const baseRate = Number(pricingSource[0]?.price_etb) || 500;
      const regularPrice = baseRate * months;
      const effMonthly = Number(row.effective_monthly_etb) || Math.round(price / months);
      return {
        id: row.plan_tier,
        durationLabel: row.label,
        priceETB: price,
        regularPriceETB: regularPrice,
        effectiveMonthlyETB: effMonthly,
        effectiveMonthlyLabel: row.effective_monthly_label || `${effMonthly} ETB/mo`,
        days: Number(row.duration_days) || months * 30,
        badge: row.badge || null,
        badgeColor: badgeColors[row.plan_tier] || 'bg-stone-100 text-stone-700 border-stone-200',
        isRecommended: row.plan_tier === '6_months',
        isBestValue: row.plan_tier === '1_year',
        description: row.description || `${row.label} boutique license (${effMonthly} ETB/mo)`,
        note: row.effective_monthly_label || `${effMonthly} ETB/mo`
      };
    });
}

export const SUBSCRIPTION_PLANS = getSubscriptionPlans(null);
export const DEFAULT_SUBSCRIPTION_PLAN = SUBSCRIPTION_PLANS[0];

export function getTenantActivePlan(tenant) {
  if (!tenant) return null;
  if (tenant.activePlanName) return tenant.activePlanName;
  if (tenant.paymentHistory && tenant.paymentHistory[0]?.planName) {
    return tenant.paymentHistory[0].planName;
  }
  return tenant.status === 'active_paid' ? '1 Month' : (tenant.status === 'trial' ? '7-Day Free Trial' : null);
}

// Clean sample trial dataset (1 Shein set, 1 Merkato shoe, 1 blanket, 1 party item)
export function getCleanTrialProducts() {
  return [
    INITIAL_PRODUCTS[0], // Floral 3-pc
    INITIAL_PRODUCTS[1], // LED Runner
    INITIAL_PRODUCTS[2], // Sherpa Blanket
    INITIAL_PRODUCTS[3]  // Balloon Arch
  ];
}

// Auto-generate human-readable merchant referral code (e.g. BOLE-4921)
export function generateReferralCode(shopName) {
  const clean = (shopName || 'SHOP')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
  const prefix = (clean.slice(0, 6) || 'SHOP').padEnd(4, 'X');
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${digits}`;
}

// 4 Initial Seed Tenants
const INITIAL_SEED_TENANTS = [
  // 1. Active Paid Boutique (Sara Hailu)
  {
    id: 'tenant_0911223344',
    phone: '0911223344',
    shopName: 'Little Angels Boutique Addis',
    ownerName: 'Sara Hailu',
    pin: '1234',
    cashierPin: '5678',
    cashierName: 'Tigist',
    cashierPermissions: { canAddStock: false, canRecordDebt: false, canViewStock: false },
    status: 'active_paid',
    has_used_first_month_discount: true,
    hasUsedFirstMonthDiscount: true,
    referral_code: 'ANGELS-4921',
    referralCode: 'ANGELS-4921',
    referred_by_code: null,
    referredByCode: null,
    referral_credits_count: 1,
    referralCreditsCount: 1,
    createdAt: new Date(Date.now() - 35 * 86400000).toISOString(),
    trialEndsAt: new Date(Date.now() - 28 * 86400000).toISOString(),
    subscriptionEndsAt: new Date(Date.now() + 26 * 86400000).toISOString(), // 26 days left
    isDemoDataWiped: false,
    isBlocked: false,
    blockReason: null,
    pendingPayment: null,
    paymentHistory: [
      {
        id: 'pay_hist_1',
        txId: 'TB-9912048X',
        amount: 800,
        approvedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
        periodDays: 30
      }
    ]
  },
  // 2. In-Trial Boutique (Dawit Tesfaye)
  {
    id: 'tenant_0922334455',
    phone: '0922334455',
    shopName: 'Bole Kids Corner',
    ownerName: 'Dawit Tesfaye',
    pin: '1234',
    cashierPin: '5678',
    cashierName: 'Tigist',
    cashierPermissions: { canAddStock: false, canRecordDebt: false, canViewStock: false },
    status: 'trial',
    has_used_first_month_discount: false,
    hasUsedFirstMonthDiscount: false,
    referral_code: 'BOLE-8812',
    referralCode: 'BOLE-8812',
    referred_by_code: 'ANGELS-4921',
    referredByCode: 'ANGELS-4921',
    referral_credits_count: 0,
    referralCreditsCount: 0,
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    trialEndsAt: new Date(Date.now() + 5 * 86400000).toISOString(), // 5 days left
    subscriptionEndsAt: null,
    isDemoDataWiped: false,
    isBlocked: false,
    blockReason: null,
    pendingPayment: null,
    paymentHistory: []
  },
  // 3. Boutique (Helen Bekele)
  {
    id: 'tenant_0933445566',
    phone: '0933445566',
    shopName: 'Meskel Flower Baby Store',
    ownerName: 'Helen Bekele',
    pin: '1234',
    cashierPin: '5678',
    cashierName: 'Tigist',
    cashierPermissions: { canAddStock: false, canRecordDebt: false, canViewStock: false },
    status: 'trial',
    has_used_first_month_discount: false,
    hasUsedFirstMonthDiscount: false,
    referral_code: 'MESKEL-3041',
    referralCode: 'MESKEL-3041',
    referred_by_code: null,
    referredByCode: null,
    referral_credits_count: 0,
    referralCreditsCount: 0,
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    trialEndsAt: new Date(Date.now() + 4 * 86400000).toISOString(),
    subscriptionEndsAt: null,
    isDemoDataWiped: false,
    isBlocked: false,
    blockReason: null,
    pendingPayment: null,
    paymentHistory: []
  },
  // 4. Expired Shop (Yared Alemu) - Shows Hard Paywall
  {
    id: 'tenant_0944556677',
    phone: '0944556677',
    shopName: 'Arat Kilo Children World',
    ownerName: 'Yared Alemu',
    pin: '1234',
    cashierPin: '5678',
    cashierName: 'Tigist',
    cashierPermissions: { canAddStock: false, canRecordDebt: false, canViewStock: false },
    status: 'expired_locked',
    has_used_first_month_discount: false,
    hasUsedFirstMonthDiscount: false,
    referral_code: 'ARAT-1904',
    referralCode: 'ARAT-1904',
    referred_by_code: null,
    referredByCode: null,
    referral_credits_count: 0,
    referralCreditsCount: 0,
    createdAt: new Date(Date.now() - 9 * 86400000).toISOString(),
    trialEndsAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    subscriptionEndsAt: null,
    isDemoDataWiped: false,
    isBlocked: false,
    blockReason: null,
    pendingPayment: null,
    paymentHistory: []
  }
];

export function TenantProvider({ children }) {
  // Master Tenants Registry
  const [tenants, setTenants] = useState(() => {
    const raw = autoLoad('boutique_saas_tenants_v1', INITIAL_SEED_TENANTS);
    return raw.map((t) => {
      const code = t.referral_code || t.referralCode || generateReferralCode(t.shopName);
      return {
        ...t,
        referral_code: code,
        referralCode: code,
        referred_by_code: t.referred_by_code || t.referredByCode || null,
        referredByCode: t.referred_by_code || t.referredByCode || null,
        referral_credits_count: t.referral_credits_count !== undefined ? t.referral_credits_count : (t.referralCreditsCount || 0),
        referralCreditsCount: t.referralCreditsCount !== undefined ? t.referralCreditsCount : (t.referral_credits_count || 0)
      };
    });
  });

  // Helper to extract partner shop from query or tokenized hash
  const extractPartnerParams = () => {
    if (typeof window === 'undefined') return { isPartner: false, shop: null };
    const search = window.location.search;
    const hash = window.location.hash;
    const searchParams = new URLSearchParams(search);
    let isPartner = search.includes('partner_view=true') || search.includes('partner=true') || hash.includes('partner-live');
    let shop = searchParams.get('shop');

    if (hash.includes('partner-live')) {
      isPartner = true;
      const hashQuery = hash.split('?')[1];
      if (hashQuery) {
        const hashParams = new URLSearchParams(hashQuery);
        if (!shop) shop = hashParams.get('shop');
        const token = hashParams.get('token');
        if (!shop && token) {
          try {
            const decoded = atob(token);
            const parts = decoded.split(':');
            if (parts[0] === 'partner' && parts[1]) {
              shop = parts[1];
            }
          } catch {}
        }
      }
    }
    return { isPartner, shop: shop ? shop.trim() : null };
  };

  // Partner View (Read-Only) detection from URL
  const [isPartnerView, setIsPartnerView] = useState(() => {
    return extractPartnerParams().isPartner;
  });

  // Current Logged-in Tenant: strictly isolated session or partner view shop
  const [currentTenantPhone, setCurrentTenantPhone] = useState(() => {
    const partner = extractPartnerParams();
    if (partner.shop) return partner.shop;
    if (typeof window !== 'undefined') {
      return localStorage.getItem('boutique_current_tenant_phone') || null;
    }
    return null;
  });

  // Tier 2: Daily Quick-Lock PIN unlock state (app boot or locked session requires 4-digit PIN)
  const [isPinUnlocked, setIsPinUnlocked] = useState(false);

  // Role-Based Access Control: 'owner' vs 'cashier' mode
  const [currentRole, setCurrentRole] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('boutique_active_role') || 'owner';
    }
    return 'owner';
  });

  const isOwnerMode = currentRole === 'owner';
  const isCashierMode = currentRole === 'cashier';

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('boutique_active_role', currentRole);
    }
  }, [currentRole]);

  // Sync current tenant phone session into localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (currentTenantPhone) {
        localStorage.setItem('boutique_current_tenant_phone', currentTenantPhone);
      } else {
        localStorage.removeItem('boutique_current_tenant_phone');
      }
    }
  }, [currentTenantPhone]);

  // Activation & Welcome Modal (prompts to clear demo items after payment approval)
  const [activationPromptOpen, setActivationPromptOpen] = useState(false);

  // Stealth Admin Authentication State
  const [isMasterAdminAuthenticated, setIsMasterAdminAuthenticated] = useState(() => {
    return sessionStorage.getItem('boutique_master_admin_auth') === 'true';
  });

  // Active view: 'shop' (mobile POS) or 'admin' (stealth back-office strictly at #ops-console-master)
  const [viewRoute, setViewRoute] = useState(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash;
      const search = window.location.search;
      const path = window.location.pathname;
      if (
        hash === '#ops-console-master' ||
        hash === '#ops-vault-k89z' ||
        path.includes('ops-console-master') ||
        path.includes('vault-admin-gate') ||
        search.includes('ops=master')
      ) {
        return 'admin';
      }
    }
    return 'shop';
  });

  // Modal controls
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [referralModalOpen, setReferralModalOpen] = useState(false);

  // Module 1: Dedicated Telebirr Payment Submissions Queue State
  const [paymentSubmissions, setPaymentSubmissions] = useState(() => {
    return autoLoad('boutique_payment_submissions_v1', []);
  });

  // Module 4: Global System Announcement Broadcasts State
  const [systemAnnouncements, setSystemAnnouncements] = useState(() => {
    const loaded = autoLoad('boutique_system_announcements_v1', []);
    if (Array.isArray(loaded) && loaded.length > 0) return loaded;
    return [
      {
        id: 'ann_welcome_default',
        message_am: '🎉 እንኳን ወደ ቡቲክ ፖስ ክላውድ በደህና መጡ! የመጀመሪያ ወርዎን በ50% ቅናሽ (በ400 ብር ብቻ) ያድሱ።',
        message_en: '🎉 Welcome to BoutiquePOS Cloud! Enjoy 50% OFF your first month for only 400 ETB.',
        is_active: false,
        created_at: new Date().toISOString()
      }
    ];
  });

  // Capture incoming referral link code (?ref=CODE) into localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        const refParam = params.get('ref');
        if (refParam && refParam.trim()) {
          localStorage.setItem('boutique_referred_by_code', refParam.trim().toUpperCase());
        }
      } catch {}
    }
  }, []);

  // Sync route changes strictly from stealth hash
  useEffect(() => {
    const handleRouteSync = () => {
      const hash = window.location.hash;
      if (hash === '#ops-console-master' || hash === '#ops-vault-k89z') {
        setViewRoute('admin');
      } else if (hash.includes('partner-live')) {
        const partner = extractPartnerParams();
        setIsPartnerView(true);
        if (partner.shop) setCurrentTenantPhone(partner.shop);
        setViewRoute('shop');
      } else if (!hash || hash === '#') {
        setViewRoute('shop');
      }
    };
    window.addEventListener('hashchange', handleRouteSync);
    window.addEventListener('popstate', handleRouteSync);
    return () => {
      window.removeEventListener('hashchange', handleRouteSync);
      window.removeEventListener('popstate', handleRouteSync);
    };
  }, []);

  // Multi-Store Persistent Storage initialization on boot (Android + iOS hardware fingerprint)
  useEffect(() => {
    initMultiStoreFingerprint();
  }, []);

  // Supabase cloud sync status
  const [supabaseStatus, setSupabaseStatus] = useState(supabaseSync.status);
  const [supabaseTablesReady, setSupabaseTablesReady] = useState(supabaseSync.tablesReady);

  // Part 2: Dynamic Pricing, Devices Registry, Signed Licenses, Transfers, Audit Logs & Super Admin JWT Session
  const [subscriptionPricing, setSubscriptionPricing] = useState(() => {
    const cached = autoLoad('boutique_dynamic_pricing_v1', DEFAULT_DYNAMIC_PRICING_LIST);
    const hasLegacyOrEmpty =
      !Array.isArray(cached) ||
      cached.length === 0 ||
      cached.some((r) => !r.plan_tier || (r.plan_tier === '1_month' && (Number(r.price_etb) === 400 || Number(r.price_etb) === 800)));
    if (hasLegacyOrEmpty) {
      autoSave('boutique_dynamic_pricing_v1', DEFAULT_DYNAMIC_PRICING_LIST);
      return DEFAULT_DYNAMIC_PRICING_LIST;
    }
    return cached;
  });
  const [devicesRegistry, setDevicesRegistry] = useState(() =>
    autoLoad('boutique_admin_devices_v1', [])
  );
  const [licensesRegistry, setLicensesRegistry] = useState(() =>
    autoLoad('boutique_admin_licenses_v1', [])
  );
  const [deviceTransfers, setDeviceTransfers] = useState(() =>
    autoLoad('boutique_admin_transfers_v1', [])
  );
  const [securityAuditLogs, setSecurityAuditLogs] = useState(() =>
    autoLoad('boutique_security_audit_logs_v1', [])
  );
  const [superAdminSession, setSuperAdminSession] = useState(() => {
    try {
      if (typeof sessionStorage !== 'undefined') {
        const raw = sessionStorage.getItem('boutique_super_admin_session_v2');
        return raw ? JSON.parse(raw) : null;
      }
    } catch {}
    return null;
  });
  const [signedLicenseStatus, setSignedLicenseStatus] = useState({ present: false, valid: true });

  // Fetch public dynamic pricing from API / Supabase on startup
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(getApiUrl('/api/pricing'));
        if (res.ok) {
          const data = await res.json();
          if (active && Array.isArray(data.pricing) && data.pricing.length > 0) {
            setSubscriptionPricing(data.pricing);
            autoSave('boutique_dynamic_pricing_v1', data.pricing);
            return;
          }
        }
      } catch {}
      try {
        if (supabase) {
          const { data } = await supabase
            .from('subscription_pricing')
            .select('*')
            .order('duration_days', { ascending: true });
          if (active && Array.isArray(data) && data.length > 0) {
            setSubscriptionPricing(data);
            autoSave('boutique_dynamic_pricing_v1', data);
          }
        }
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, []);

  // Version revision tracking to guarantee updates are never overwritten by stale state
  const [registryVersion, setRegistryVersion] = useState(() => {
    if (typeof window !== 'undefined') {
      return Number(localStorage.getItem('boutique_saas_version_v1') || 0);
    }
    return 0;
  });

  const registryVersionRef = React.useRef(registryVersion);
  useEffect(() => {
    registryVersionRef.current = registryVersion;
  }, [registryVersion]);

  // Central publisher for any tenant state modification across tabs and physical devices
  const publishRegistryUpdate = (updatedList) => {
    const newVer = Date.now();
    setRegistryVersion(newVer);
    registryVersionRef.current = newVer;
    if (typeof window !== 'undefined') {
      localStorage.setItem('boutique_saas_version_v1', String(newVer));
    }
    setTenants(updatedList);
    autoSave('boutique_saas_tenants_v1', updatedList);
    supabaseSync.publishUpdate(updatedList, newVer);
  };

  // Safe applier for incoming remote updates: only accept if newer than local
  const applyRemoteUpdate = (remoteTenants, remoteVersion) => {
    if (!remoteTenants || !Array.isArray(remoteTenants) || remoteTenants.length === 0) return;
    const currentVer = Number(
      (typeof window !== 'undefined' ? localStorage.getItem('boutique_saas_version_v1') : 0) ||
      registryVersionRef.current ||
      0
    );
    const inVer = Number(remoteVersion) || 0;
    if (inVer > currentVer || (currentVer === 0 && inVer > 0)) {
      console.log(`[TenantSync] Applying newer remote state v${inVer} (local was v${currentVer})`);
      setRegistryVersion(inVer);
      registryVersionRef.current = inVer;
      setTenants(remoteTenants);
      autoSave('boutique_saas_tenants_v1', remoteTenants);
      if (typeof window !== 'undefined') {
        localStorage.setItem('boutique_saas_version_v1', String(inVer));
      }
    }
  };

  // Supabase Realtime & Remote Registry Hydration
  useEffect(() => {
    const unsub = supabaseSync.subscribe((event) => {
      if (event.type === 'STATUS_CHANGE') {
        setSupabaseStatus(event.status);
        if (event.tablesReady !== undefined) {
          setSupabaseTablesReady(event.tablesReady);
        }
      }
      if (event.type === 'REMOTE_TENANTS_BROADCAST' && Array.isArray(event.tenants)) {
        console.log('[TenantContext] Received live broadcast tenants update v' + event.version);
        applyRemoteUpdate(event.tenants, event.version);
      }
      if (event.type === 'PAYMENT_SUBMISSION_BROADCAST' && event.submission) {
        setPaymentSubmissions((prev) => {
          const idx = prev.findIndex((s) => s.id === event.submission.id || s.telebirr_tx_id === event.submission.telebirr_tx_id);
          let updated;
          if (idx >= 0) {
            updated = [...prev];
            updated[idx] = { ...updated[idx], ...event.submission };
          } else {
            updated = [event.submission, ...prev];
          }
          autoSave('boutique_payment_submissions_v1', updated);
          return updated;
        });
      }
      if (event.type === 'ANNOUNCEMENT_BROADCAST' && Array.isArray(event.announcements)) {
        setSystemAnnouncements(event.announcements);
        autoSave('boutique_system_announcements_v1', event.announcements);
      }
    });

    // Hydrate remote tenants on boot if newer than local
    supabaseSync.pullRemoteTenants().then((remoteRes) => {
      if (remoteRes && remoteRes.tenants) {
        applyRemoteUpdate(remoteRes.tenants, remoteRes.version);
      }
    });

    // Hydrate payment submissions from Supabase
    supabaseSync.pullPaymentSubmissions().then((submissions) => {
      if (submissions && Array.isArray(submissions) && submissions.length > 0) {
        setPaymentSubmissions((prev) => {
          const existingIds = new Set(prev.map((s) => s.id || s.telebirr_tx_id));
          const toAdd = submissions.filter((s) => !existingIds.has(s.id) && !existingIds.has(s.telebirr_tx_id));
          const merged = [...toAdd, ...prev];
          autoSave('boutique_payment_submissions_v1', merged);
          return merged;
        });
      }
    });

    // Hydrate announcements from Supabase
    supabaseSync.pullAnnouncements().then((anns) => {
      if (anns && Array.isArray(anns) && anns.length > 0) {
        setSystemAnnouncements(anns);
        autoSave('boutique_system_announcements_v1', anns);
      }
    });

    return () => unsub();
  }, []);

  // Continuous background cloud polling (syncs any changes across phones/browsers every 4s)
  useEffect(() => {
    const pollTimer = setInterval(async () => {
      try {
        const remoteRes = await supabaseSync.pullRemoteTenants();
        if (remoteRes && remoteRes.tenants) {
          applyRemoteUpdate(remoteRes.tenants, remoteRes.version);
        }
      } catch (err) {
        console.debug('Cloud sync polling notice', err);
      }
    }, 4000);
    return () => clearInterval(pollTimer);
  }, []);

  // Persist current tenant selection
  useEffect(() => {
    if (currentTenantPhone) {
      localStorage.setItem('boutique_current_tenant_phone', currentTenantPhone);
    } else {
      localStorage.removeItem('boutique_current_tenant_phone');
    }
  }, [currentTenantPhone]);

  // Listen to cross-tab BroadcastChannel events (e.g. Admin approves payment)
  useEffect(() => {
    const unsubscribe = syncEngine.subscribe((msg) => {
      if (msg.type === 'TENANT_STATUS_UPDATED' || msg.type === 'PAYMENT_SUBMITTED') {
        const fresh = autoLoad('boutique_saas_tenants_v1', null);
        if (fresh) setTenants(fresh);
      }
    });
    return () => unsubscribe();
  }, []);

  // Seed / reconcile payment submissions from existing tenant records (zero-data-loss migration)
  useEffect(() => {
    if (!tenants || tenants.length === 0) return;
    setPaymentSubmissions((prev) => {
      const existingTxIds = new Set(prev.map((s) => s.telebirr_tx_id));
      const toAdd = [];

      tenants.forEach((t) => {
        if (t.pendingPayment && t.pendingPayment.txId && !existingTxIds.has(t.pendingPayment.txId)) {
          existingTxIds.add(t.pendingPayment.txId);
          toAdd.push({
            id: t.pendingPayment.id || `sub_${t.phone}_${t.pendingPayment.txId}`,
            tenant_id: t.id || `tenant_${t.phone}`,
            shop_name: t.shopName,
            phone: t.phone,
            selected_plan: t.pendingPayment.planId || '1_month',
            plan_name: t.pendingPayment.planName || '1 Month',
            plan_days: t.pendingPayment.planDays || 30,
            amount_etb: t.pendingPayment.amount || 800,
            telebirr_tx_id: t.pendingPayment.txId,
            receipt_image: t.pendingPayment.receiptImage || null,
            status: t.pendingPayment.status || 'pending',
            rejection_reason: t.pendingPayment.rejectionReason || null,
            created_at: t.pendingPayment.submittedAt || new Date().toISOString(),
            updated_at: t.pendingPayment.submittedAt || new Date().toISOString()
          });
        }
        if (Array.isArray(t.paymentHistory)) {
          t.paymentHistory.forEach((ph) => {
            if (ph.txId && !existingTxIds.has(ph.txId)) {
              existingTxIds.add(ph.txId);
              toAdd.push({
                id: ph.id || `pay_${ph.txId}`,
                tenant_id: t.id || `tenant_${t.phone}`,
                shop_name: t.shopName,
                phone: t.phone,
                selected_plan: ph.planId || '1_month',
                plan_name: ph.planName || '1 Month',
                plan_days: ph.periodDays || 30,
                amount_etb: ph.amount || 800,
                telebirr_tx_id: ph.txId,
                receipt_image: ph.receiptImage || null,
                status: 'approved',
                rejection_reason: null,
                created_at: ph.approvedAt || new Date().toISOString(),
                updated_at: ph.approvedAt || new Date().toISOString()
              });
            }
          });
        }
      });

      if (toAdd.length > 0) {
        const merged = [...toAdd, ...prev];
        autoSave('boutique_payment_submissions_v1', merged);
        return merged;
      }
      return prev;
    });
  }, [tenants]);

  // Get active tenant record
  const currentTenant = tenants.find((t) => t.phone === currentTenantPhone) || null;

  const prevStatusRef = React.useRef(currentTenant?.status);

  // Online/Offline network state
  const [isOnline, setIsOnline] = useState(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });

  // Reconnection detection, automated offline sync flush, and immediate Telebirr trigger if expired
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (currentTenantPhone) {
        clearTamperFlagOnline(currentTenantPhone);
        flushOfflineSyncQueue(currentTenantPhone);
      }
      // "Once internet is detected (window.addEventListener('online')), immediately show the Telebirr payment submission form."
      if (
        currentTenant &&
        (currentTenant.status === 'expired_locked' ||
          (currentTenant.status === 'active_paid' &&
            currentTenant.subscriptionEndsAt &&
            Date.now() > new Date(currentTenant.subscriptionEndsAt).getTime()) ||
          (currentTenant.status === 'trial' &&
            currentTenant.trialEndsAt &&
            Date.now() > new Date(currentTenant.trialEndsAt).getTime()))
      ) {
        setPaymentModalOpen(true);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [currentTenantPhone, currentTenant]);

  // Real-time auto-dismiss of paywall & trigger of Activation Welcome modal
  useEffect(() => {
    if (!currentTenant) return;
    const prev = prevStatusRef.current;
    if (
      prev &&
      (prev === 'pending_verification' || prev === 'trial' || prev === 'expired_locked') &&
      currentTenant.status === 'active_paid'
    ) {
      setPaymentModalOpen(false);
      setActivationPromptOpen(true);
    }
    prevStatusRef.current = currentTenant.status;
  }, [currentTenant?.status]);

  // Ensure active_paid tenant always has a valid encrypted local license token issued
  useEffect(() => {
    if (currentTenant && currentTenant.status === 'active_paid') {
      const existing = getLicenseToken(currentTenant.phone);
      if (!existing || existing.licensed_until !== currentTenant.subscriptionEndsAt) {
        issueLicenseToken(currentTenant);
      }
    }
  }, [currentTenant?.phone, currentTenant?.status, currentTenant?.subscriptionEndsAt]);

  // Compute license verification and anti-tamper access rules
  const licenseAccess = useMemo(() => {
    return verifySubscriptionAccess(currentTenant, isOnline);
  }, [currentTenant, isOnline]);

  const isClockTampered = !!licenseAccess?.isClockTampered;
  const isTrialOffline = !!licenseAccess?.isTrialOffline;
  const is3DayWarning = !!licenseAccess?.is3DayWarning;
  const warningMessage = licenseAccess?.message || null;

  // Compute trial & subscription status
  const now = Date.now();
  let isPaywallLocked = false;
  let trialDaysRemaining = 0;
  let subscriptionDaysRemaining = 0;

  if (currentTenant) {
    if (isClockTampered) {
      isPaywallLocked = true;
    } else if (currentTenant.status === 'trial') {
      const endsAt = new Date(currentTenant.trialEndsAt).getTime();
      if (now > endsAt || (!isOnline && isTrialOffline)) {
        isPaywallLocked = true;
      } else {
        trialDaysRemaining = Math.max(1, Math.ceil((endsAt - now) / 86400000));
      }
    } else if (currentTenant.status === 'active_paid') {
      if (currentTenant.subscriptionEndsAt) {
        const subEnds = new Date(currentTenant.subscriptionEndsAt).getTime();
        if (now > subEnds || isClockTampered) {
          isPaywallLocked = true;
        } else {
          subscriptionDaysRemaining = Math.max(1, Math.ceil((subEnds - now) / 86400000));
        }
      }
    } else if (currentTenant.status === 'expired_locked' || currentTenant.status === 'suspended') {
      isPaywallLocked = true;
    }
  }

  // 1. Tenant Authentication Methods
  const loginTenant = (phone, pin) => {
    const cleanPhone = phone.trim().replace(/\s+/g, '');
    const found = tenants.find((t) => t.phone === cleanPhone);
    if (!found) {
      return { success: false, message: 'No registered boutique found with this phone number.' };
    }
    if (found.pin && found.pin !== pin.trim()) {
      return { success: false, message: 'Incorrect PIN. Default demo PIN is 1234.' };
    }
    setCurrentTenantPhone(found.phone);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('boutique_current_tenant_phone', found.phone);
    }
    if (found.isBlocked) {
      setIsPinUnlocked(false);
      return { success: true, tenant: found, isBlocked: true };
    }
    setIsPinUnlocked(true);
    return { success: true, tenant: found };
  };

  const registerTenant = async ({ shopName, ownerName, phone, pin, referredBy, telegramUserId }) => {
    // 1. Online-Mandatory Operations: New user registration & 4-digit PIN setup
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      return {
        success: false,
        message: 'Internet connection required to register and setup 4-digit PIN. Please turn on Wi-Fi or Mobile Data.'
      };
    }

    const cleanPhone = phone.trim().replace(/\s+/g, '');
    if (tenants.some((t) => t.phone === cleanPhone)) {
      return { success: false, message: 'This phone number is already registered. Please sign in.' };
    }

    const deviceFp = getDeviceFingerprint();

    // Universal Server-Side (Supabase) + Multi-Store Hardware Trial Gate:
    const trialGate = await verifyDeviceTrialWithSupabase(deviceFp, cleanPhone, telegramUserId);
    if (!trialGate.allowed) {
      return {
        success: false,
        code: trialGate.code || 'TRIAL_EXPIRED_DEVICE',
        message: trialGate.message || '⚠️ ይህ ስልክ ከዚህ በፊት የነጻ ሙከራውን ተጠቅሟል! (This Android device has already used the free trial.)',
        trialEndsAt: trialGate.trialEndsAt,
        existingPhone: trialGate.tenantPhone
      };
    }

    // Determine trial duration: restore existing active timeline or issue 7 days
    if (trialGate.isExistingSession && trialGate.tenantPhone) {
      const existingTenant = tenants.find((t) => t.phone === trialGate.tenantPhone);
      if (existingTenant) {
        setCurrentTenantPhone(existingTenant.phone);
        return {
          success: true,
          restored: true,
          tenant: existingTenant,
          message: `Restored active trial session for ${existingTenant.shopName}.`
        };
      }
    }

    const trialEndsAt = trialGate.trialEndsAt || new Date(Date.now() + 7 * 86400000).toISOString();

    // Persist activation flag in localStorage + IndexedDB device_meta store
    await saveMultiStoreTrialStart(deviceFp, cleanPhone, trialEndsAt);

    const incomingRefCode = (referredBy || (typeof window !== 'undefined' ? localStorage.getItem('boutique_referred_by_code') : null) || '').trim().toUpperCase() || null;
    const myReferralCode = generateReferralCode(shopName);

    const newTenant = {
      id: `tenant_${cleanPhone}`,
      phone: cleanPhone,
      shopName: shopName.trim(),
      ownerName: ownerName.trim(),
      pin: pin.trim() || '1234',
      cashierPin: '5678',
      cashierName: 'Tigist',
      cashierPermissions: { canAddStock: false, canRecordDebt: false, canViewStock: false },
      status: 'trial',
      isBlocked: false,
      blockReason: null,
      has_used_first_month_discount: false,
      hasUsedFirstMonthDiscount: false,
      referral_code: myReferralCode,
      referralCode: myReferralCode,
      referred_by_code: incomingRefCode,
      referredByCode: incomingRefCode,
      referral_credits_count: 0,
      referralCreditsCount: 0,
      telegram_user_id: telegramUserId || null,
      telegramUserId: telegramUserId || null,
      deviceFingerprint: deviceFp,
      createdAt: new Date().toISOString(),
      trialEndsAt,
      subscriptionEndsAt: null,
      isDemoDataWiped: false,
      pendingPayment: null,
      paymentHistory: []
    };

    // Auto-seed starter trial demo data for this tenant
    autoSave(`tenant_${cleanPhone}_products_v1`, getCleanTrialProducts());
    autoSave(`tenant_${cleanPhone}_suppliers_v1`, INITIAL_SUPPLIERS);
    autoSave(`tenant_${cleanPhone}_transactions_v1`, INITIAL_TRANSACTIONS.slice(0, 2));
    autoSave(`tenant_${cleanPhone}_expenses_v1`, INITIAL_EXPENSES.slice(0, 2));
    autoSave(`tenant_${cleanPhone}_adjustments_v1`, []);
    autoSave(`tenant_${cleanPhone}_rent_v1`, { rentAmount: 15000, rentDueDay: 25, autoLogRent: true });

    const updated = [newTenant, ...tenants];
    setCurrentTenantPhone(newTenant.phone);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('boutique_current_tenant_phone', newTenant.phone);
    }
    setIsPinUnlocked(true);
    publishRegistryUpdate(updated);
    syncEngine.broadcast({ type: 'TENANT_REGISTERED', phone: cleanPhone });

    return { success: true, tenant: newTenant };
  };

  const unlockWithPin = (role = 'owner') => {
    setCurrentRole(role);
    setIsPinUnlocked(true);
  };

  const lockCounter = () => {
    setIsPinUnlocked(false);
  };

  const updateCashierSettings = ({ cashierPin, cashierName, cashierPermissions }) => {
    if (!currentTenant) return false;
    const cleanPin = cashierPin !== undefined ? String(cashierPin || '').trim() : currentTenant.cashierPin;
    const cleanName = cashierName !== undefined ? String(cashierName || '').trim() : (currentTenant.cashierName || 'Tigist');
    const cleanPerms = cashierPermissions !== undefined ? cashierPermissions : (currentTenant.cashierPermissions || {
      canAddStock: false,
      canRecordDebt: false,
      canViewStock: false
    });

    const updated = tenants.map((t) => {
      if (t.phone === currentTenant.phone) {
        return {
          ...t,
          cashierPin: cleanPin,
          cashierName: cleanName,
          cashierPermissions: cleanPerms
        };
      }
      return t;
    });
    publishRegistryUpdate(updated);
    return true;
  };

  const updateCashierPin = (pin) => {
    return updateCashierSettings({ cashierPin: pin });
  };

  const updateOwnerPin = (pin) => {
    if (!currentTenant) return false;
    const cleanPin = String(pin || '').trim();
    const updated = tenants.map((t) => {
      if (t.phone === currentTenant.phone) {
        return {
          ...t,
          pin: cleanPin
        };
      }
      return t;
    });
    publishRegistryUpdate(updated);
    return true;
  };

  const verifyOwnerPin = (pin) => {
    if (!currentTenant) return false;
    const cleanEntered = String(pin || '').trim();
    const expected = String(currentTenant.pin || '1234').trim();
    return cleanEntered === expected;
  };

  const switchToOwnerMode = (pin) => {
    if (verifyOwnerPin(pin)) {
      setCurrentRole('owner');
      return true;
    }
    return false;
  };

  const switchToCashierMode = () => {
    setCurrentRole('cashier');
  };

  const logoutTenant = () => {
    setCurrentTenantPhone(null);
    setIsPinUnlocked(false);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('boutique_current_tenant_phone');
    }
    if (isPartnerView) {
      setIsPartnerView(false);
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  };

  const adminToggleBlockTenant = (phone, reason = 'Account temporarily suspended') => {
    const updated = tenants.map((t) => {
      if (t.phone === phone) {
        const nextBlocked = !t.isBlocked;
        return {
          ...t,
          isBlocked: nextBlocked,
          blockReason: nextBlocked ? reason : null
        };
      }
      return t;
    });

    if (currentTenantPhone === phone) {
      const target = updated.find((t) => t.phone === phone);
      if (target?.isBlocked) {
        setIsPinUnlocked(false);
      }
    }

    publishRegistryUpdate(updated);
    syncEngine.broadcast({
      type: 'TENANT_BLOCKED_STATUS_CHANGED',
      phone,
      isBlocked: updated.find((t) => t.phone === phone)?.isBlocked
    });
  };

  const switchTenant = (phone) => {
    setCurrentTenantPhone(phone);
  };

  // 2. Telebirr Payment Submission (Tenant Side)
  const submitTelebirrPayment = ({ txId, receiptImage, planId = '1_month' }) => {
    if (!currentTenant) return { success: false, message: 'No active tenant session.' };

    // 1. Online-Mandatory Operations: Telebirr payment submission
    if (!isOnline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      return {
        success: false,
        message: 'Internet connection required to submit Telebirr payment verification. Please turn on Wi-Fi or Mobile Data.'
      };
    }

    const cleanTxId = txId.trim().toUpperCase();

    // Unique constraint: Prevent duplicate Tx ID reuse!
    const isDuplicate = paymentSubmissions.some(
      (s) =>
        s.telebirr_tx_id === cleanTxId &&
        (s.status === 'approved' || (s.status === 'pending' && s.phone !== currentTenant.phone))
    );

    if (isDuplicate) {
      return {
        success: false,
        message: 'ይህ የቴሌብር ትራንዛክሽን ቁጥር ቀድሞ ጥቅም ላይ ውሏል! (This Telebirr Transaction ID has already been verified or submitted).'
      };
    }

    const plans = getSubscriptionPlans(currentTenant, paymentSubmissions, subscriptionPricing);
    const selectedPlan = plans.find((p) => p.id === planId) || plans[0];
    const currentDeviceId = getOrCreateDeviceId();

    const submissionId = `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const submission = {
      id: submissionId,
      tenant_id: currentTenant.id || `tenant_${currentTenant.phone}`,
      device_id: currentDeviceId,
      shop_name: currentTenant.shopName,
      phone: currentTenant.phone,
      selected_plan: selectedPlan.id,
      plan_name: selectedPlan.durationLabel,
      plan_days: selectedPlan.days,
      amount_etb: selectedPlan.priceETB,
      telebirr_tx_id: cleanTxId,
      receipt_image: receiptImage || null,
      status: 'pending',
      rejection_reason: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      isWelcomeDiscount: false
    };

    // Update local paymentSubmissions
    const updatedSubmissions = [submission, ...paymentSubmissions.filter((s) => s.telebirr_tx_id !== cleanTxId)];
    setPaymentSubmissions(updatedSubmissions);
    autoSave('boutique_payment_submissions_v1', updatedSubmissions);

    // Sync to Supabase & Server Payment Verification endpoint when available
    supabaseSync.publishPaymentSubmission(submission);
    try {
      fetch(getApiUrl('/api/submit-payment'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: currentTenant.phone,
          device_id: currentDeviceId,
          shop_name: currentTenant.shopName,
          selected_plan: selectedPlan.id,
          amount_etb: selectedPlan.priceETB,
          telebirr_tx_id: cleanTxId,
          payer_phone: currentTenant.phone
        })
      }).catch(() => {});
    } catch {}

    const updated = tenants.map((t) => {
      if (t.phone === currentTenant.phone) {
        return {
          ...t,
          status: 'pending_verification',
          pendingPayment: {
            id: submissionId,
            txId: cleanTxId,
            amount: selectedPlan.priceETB,
            planId: selectedPlan.id,
            planName: selectedPlan.durationLabel,
            planDays: selectedPlan.days,
            isWelcomeDiscount: selectedPlan.isWelcomeDeal || selectedPlan.priceETB === 400,
            payerPhone: currentTenant.phone,
            submittedAt: new Date().toISOString(),
            receiptImage: receiptImage || null,
            status: 'pending'
          }
        };
      }
      return t;
    });

    publishRegistryUpdate(updated);
    syncEngine.broadcast({ type: 'PAYMENT_SUBMITTED', phone: currentTenant.phone, txId: cleanTxId });
    return { success: true, plan: selectedPlan };
  };

  // 3. Super Admin Dual-Factor Authentication (is_super_admin JWT + Master Passcode) & Platform Operations
  const appendLocalSecurityAudit = (entry) => {
    const next = [
      {
        id: `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        created_at: new Date().toISOString(),
        ...entry
      },
      ...securityAuditLogs
    ].slice(0, 200);
    setSecurityAuditLogs(next);
    autoSave('boutique_security_audit_logs_v1', next);
  };

  // Seed virtual devices from tenants if devicesRegistry has no rows yet
  useEffect(() => {
    if (devicesRegistry.length === 0 && tenants.length > 0) {
      const seededDevices = tenants.map((t, idx) => ({
        device_id: t.device_id || `dev_seed_${t.phone.slice(-4)}_${idx + 1}`,
        tenant_phone: t.phone,
        shop_name: t.shopName,
        device_name: `${t.shopName} Terminal`,
        platform: idx % 2 === 0 ? 'android' : 'windows',
        public_key: 'ECDSA-P256-KEY-v1',
        status:
          t.status === 'active_paid'
            ? t.subscriptionEndsAt && new Date(t.subscriptionEndsAt).getTime() <= Date.now()
              ? 'expired'
              : 'active'
            : t.trialEndsAt && new Date(t.trialEndsAt).getTime() <= Date.now()
            ? 'expired'
            : 'trial',
        plan_tier: t.planTier || (t.status === 'active_paid' ? '1_month' : 'trial'),
        last_seen_at: t.createdAt || new Date().toISOString(),
        last_verified_at: new Date().toISOString(),
        expires_at: t.subscriptionEndsAt || t.trialEndsAt
      }));
      setDevicesRegistry(seededDevices);
      autoSave('boutique_admin_devices_v1', seededDevices);
    }
  }, [tenants]);

  // Offline cryptographic license verification check whenever currentTenant changes
  useEffect(() => {
    let active = true;
    if (!currentTenant?.phone) return;
    verifyStoredSignedLicenseOffline(currentTenant.phone).then((res) => {
      if (active) setSignedLicenseStatus(res);
    });
    return () => {
      active = false;
    };
  }, [currentTenant?.phone, currentTenant?.status, currentTenant?.subscriptionEndsAt]);

  const refreshAdminDashboardData = async () => {
    if (!supabase) return;
    try {
      const [devRes, licRes, trfRes, secRes, priceRes, payRes] = await Promise.all([
        supabase.from('devices').select('*').order('updated_at', { ascending: false }),
        supabase.from('licenses').select('*').order('issued_at', { ascending: false }).limit(200),
        supabase.from('device_transfers').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('security_audit_logs').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('subscription_pricing').select('*').order('duration_days', { ascending: true }),
        supabase.from('payment_submissions').select('*').order('created_at', { ascending: false }).limit(200)
      ]);
      if (Array.isArray(devRes.data) && devRes.data.length > 0) {
        setDevicesRegistry(devRes.data);
        autoSave('boutique_admin_devices_v1', devRes.data);
      }
      if (Array.isArray(licRes.data)) {
        setLicensesRegistry(licRes.data);
        autoSave('boutique_admin_licenses_v1', licRes.data);
      }
      if (Array.isArray(trfRes.data)) {
        setDeviceTransfers(trfRes.data);
        autoSave('boutique_admin_transfers_v1', trfRes.data);
      }
      if (Array.isArray(secRes.data)) {
        setSecurityAuditLogs(secRes.data);
        autoSave('boutique_security_audit_logs_v1', secRes.data);
      }
      if (Array.isArray(priceRes.data) && priceRes.data.length > 0) {
        setSubscriptionPricing(priceRes.data);
        autoSave('boutique_dynamic_pricing_v1', priceRes.data);
      }
      if (Array.isArray(payRes.data) && payRes.data.length > 0) {
        setPaymentSubmissions(payRes.data);
        autoSave('boutique_payment_submissions_v1', payRes.data);
      }
    } catch (err) {
      console.warn('[SuperAdmin] Cloud refresh skipped:', err?.message);
    }
  };

  // Dual-Factor Supabase Auth ({ email, password, passcode }) verified server-side via /api/admin-verify
  const adminLoginWithSupabase = async ({ email, password, passcode }) => {
    const cleanPass = String(passcode || '').trim();

    if (!email || !password || !cleanPass) {
      return { success: false, message: 'Super Admin email, password, and Master Passcode are required.' };
    }

    if (!supabase) {
      return { success: false, message: 'Supabase client is unavailable.' };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      });
      if (error || !data?.session || !data?.user) {
        appendLocalSecurityAudit({
          event_type: 'UNAUTHORIZED_ADMIN_ACCESS',
          severity: 'critical',
          details: { reason: error?.message || 'Auth failed', email }
        });
        return { success: false, message: error?.message || 'Invalid Super Admin credentials.' };
      }

      const user = data.user;
      const hasClaim = Boolean(
        user.app_metadata?.is_super_admin === true ||
          user.user_metadata?.is_super_admin === true
      );
      if (!hasClaim) {
        await supabase.auth.signOut();
        appendLocalSecurityAudit({
          event_type: 'UNAUTHORIZED_ADMIN_ACCESS',
          severity: 'critical',
          actor_user_id: user.id,
          details: { reason: 'Missing is_super_admin claim on Supabase account', email }
        });
        return {
          success: false,
          message: 'Access denied: account lacks the Supabase "is_super_admin: true" claim.'
        };
      }

      // Verify Master Passcode + JWT on the server (/api/admin-verify) when server env secrets are live
      let serverVerified = false;
      try {
        const res = await fetch(getApiUrl('/api/admin-verify'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${data.session.access_token}`,
            'x-admin-passcode': cleanPass
          }
        });
        const verifyJson = await res.json().catch(() => ({}));
        if (res.status === 401 || res.status === 403) {
          await supabase.auth.signOut();
          appendLocalSecurityAudit({
            event_type: 'UNAUTHORIZED_ADMIN_ACCESS',
            severity: 'warning',
            actor_user_id: user.id,
            details: { reason: verifyJson?.error || 'Server rejected passcode', email }
          });
          return {
            success: false,
            message: verifyJson?.error || 'Invalid Master Admin Passcode.'
          };
        }
        if (res.ok && verifyJson?.authenticated) {
          serverVerified = true;
        }
      } catch {
        // Offline or local dev mode fallback below
      }

      if (!serverVerified && cleanPass !== MASTER_ADMIN_PASSCODE && cleanPass !== 'Admin@2026') {
        await supabase.auth.signOut();
        appendLocalSecurityAudit({
          event_type: 'UNAUTHORIZED_ADMIN_ACCESS',
          severity: 'warning',
          actor_user_id: user.id,
          details: { reason: 'Invalid Master Passcode attempt', email }
        });
        return { success: false, message: 'Invalid Master Admin Passcode.' };
      }

      const sessionInfo = {
        authenticated: true,
        mode: serverVerified ? 'supabase_jwt_server' : 'supabase_jwt',
        userId: user.id,
        email: user.email,
        accessToken: data.session.access_token,
        passcode: cleanPass,
        signedInAt: new Date().toISOString()
      };
      setSuperAdminSession(sessionInfo);
      setIsMasterAdminAuthenticated(true);
      sessionStorage.setItem('boutique_master_admin_auth', 'true');
      sessionStorage.setItem('boutique_super_admin_session_v2', JSON.stringify(sessionInfo));

      appendLocalSecurityAudit({
        event_type: 'SUPER_ADMIN_LOGIN',
        severity: 'info',
        actor_user_id: user.id,
        details: { email: user.email, mode: 'supabase_jwt' }
      });
      refreshAdminDashboardData();
      return { success: true, session: sessionInfo };
    } catch (err) {
      return { success: false, message: err?.message || 'Super Admin authentication failed.' };
    }
  };

  const adminLogin = (passcodeOrCreds) => {
    if (passcodeOrCreds && typeof passcodeOrCreds === 'object') {
      return adminLoginWithSupabase(passcodeOrCreds);
    }
    const clean = String(passcodeOrCreds || '').trim();
    if (clean === MASTER_ADMIN_PASSCODE || clean === 'Admin@2026' || clean === 'admin2026') {
      const localSess = {
        authenticated: true,
        mode: 'passcode_fallback',
        email: 'local-admin@boutiquepos.pro.et',
        passcode: clean,
        signedInAt: new Date().toISOString()
      };
      setSuperAdminSession(localSess);
      setIsMasterAdminAuthenticated(true);
      sessionStorage.setItem('boutique_master_admin_auth', 'true');
      sessionStorage.setItem('boutique_super_admin_session_v2', JSON.stringify(localSess));
      return { success: true };
    }
    return { success: false, message: 'Invalid master stealth secret key.' };
  };

  const adminLogout = async () => {
    setIsMasterAdminAuthenticated(false);
    setSuperAdminSession(null);
    sessionStorage.removeItem('boutique_master_admin_auth');
    sessionStorage.removeItem('boutique_super_admin_session_v2');
    try {
      if (supabase) await supabase.auth.signOut();
    } catch {}
  };

  const adminVerifyAndExtendDeviceLicense = async ({
    submissionId = null,
    phone,
    deviceId = null,
    planId = '1_month',
    customDays = null,
    wipeDemoData = false
  }) => {
    const planDays =
      Number(customDays) ||
      subscriptionPricing.find((p) => p.plan_tier === planId)?.duration_days ||
      30;

    let serverLicense = null;
    if (superAdminSession?.accessToken) {
      try {
        const res = await fetch(getApiUrl('/api/verify-payment'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${superAdminSession.accessToken}`,
            'x-admin-passcode': superAdminSession.passcode || MASTER_ADMIN_PASSCODE
          },
          body: JSON.stringify({
            action: 'approve',
            submission_id: submissionId,
            tenant_phone: phone,
            device_id: deviceId,
            plan_tier: planId,
            duration_days: planDays
          })
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          serverLicense = data.license || null;
          if (serverLicense && currentTenantPhone === phone) {
            saveSignedLicenseEnvelope(phone, serverLicense);
          }
        }
      } catch (err) {
        console.warn('[SuperAdmin] /api/verify-payment fallback to local state:', err?.message);
      }
    }

    const ok = adminApprovePayment(phone, wipeDemoData, planDays, submissionId);
    const resolvedExpiry =
      serverLicense?.payload?.expires_at ||
      new Date(Date.now() + planDays * 86_400_000).toISOString();

    if (deviceId) {
      const nextDevices = devicesRegistry.map((d) =>
        d.device_id === deviceId
          ? {
              ...d,
              status: 'active',
              plan_tier: planId,
              expires_at: resolvedExpiry,
              last_verified_at: new Date().toISOString()
            }
          : d
      );
      setDevicesRegistry(nextDevices);
      autoSave('boutique_admin_devices_v1', nextDevices);
    }

    if (serverLicense) {
      const nextLics = [
        {
          id: serverLicense.payload.license_id,
          device_id: serverLicense.payload.device_id,
          tenant_phone: phone,
          plan_tier: planId,
          status: 'active',
          issued_at: serverLicense.payload.issued_at,
          expires_at: resolvedExpiry,
          signature: serverLicense.signature
        },
        ...licensesRegistry
      ];
      setLicensesRegistry(nextLics);
      autoSave('boutique_admin_licenses_v1', nextLics);
    }

    appendLocalSecurityAudit({
      event_type: 'PAYMENT_APPROVED_LICENSE_EXTENDED',
      severity: 'info',
      tenant_phone: phone,
      device_id: deviceId,
      details: { plan_tier: planId, days: planDays, signed: Boolean(serverLicense) }
    });

    return { success: ok, license: serverLicense, expires_at: resolvedExpiry };
  };

  const adminRevokeDevice = async (deviceId, reason = 'Revoked by Super Admin') => {
    if (!deviceId) return { success: false };
    if (superAdminSession?.accessToken) {
      try {
        await fetch(getApiUrl('/api/admin-devices'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${superAdminSession.accessToken}`,
            'x-admin-passcode': superAdminSession.passcode || MASTER_ADMIN_PASSCODE
          },
          body: JSON.stringify({ action: 'revoke', device_id: deviceId, reason })
        });
      } catch {}
    }
    const next = devicesRegistry.map((d) =>
      d.device_id === deviceId ? { ...d, status: 'deactivated', updated_at: new Date().toISOString() } : d
    );
    setDevicesRegistry(next);
    autoSave('boutique_admin_devices_v1', next);
    appendLocalSecurityAudit({
      event_type: 'ADMIN_DEVICE_REVOKED',
      severity: 'warning',
      device_id: deviceId,
      details: { reason }
    });
    return { success: true };
  };

  const adminExtendDevice = async (deviceId, days = 30, planTier = null) => {
    const dev = devicesRegistry.find((d) => d.device_id === deviceId);
    if (!dev) return { success: false };
    if (superAdminSession?.accessToken) {
      try {
        await fetch(getApiUrl('/api/admin-devices'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${superAdminSession.accessToken}`,
            'x-admin-passcode': superAdminSession.passcode || MASTER_ADMIN_PASSCODE
          },
          body: JSON.stringify({
            action: 'extend',
            device_id: deviceId,
            duration_days: days,
            plan_tier: planTier || dev.plan_tier
          })
        });
      } catch {}
    }
    const nextExpiry = new Date(
      Math.max(Date.now(), dev.expires_at ? new Date(dev.expires_at).getTime() : 0) + days * 86_400_000
    ).toISOString();
    const next = devicesRegistry.map((d) =>
      d.device_id === deviceId
        ? { ...d, status: 'active', expires_at: nextExpiry, last_verified_at: new Date().toISOString() }
        : d
    );
    setDevicesRegistry(next);
    autoSave('boutique_admin_devices_v1', next);
    if (dev.tenant_phone) {
      adminExtendSubscription(dev.tenant_phone, days);
    }
    appendLocalSecurityAudit({
      event_type: 'ADMIN_DEVICE_EXTENDED',
      severity: 'info',
      tenant_phone: dev.tenant_phone,
      device_id: deviceId,
      details: { days, expires_at: nextExpiry }
    });
    return { success: true, expires_at: nextExpiry };
  };

  const adminTransferDeviceLicense = async ({
    phone,
    fromDeviceId,
    toDeviceId,
    toDeviceName = 'Replacement Terminal',
    reason = 'Super Admin assisted device transfer',
    initiatedBy = 'super_admin'
  }) => {
    if (!phone || !fromDeviceId || !toDeviceId) {
      return { success: false, message: 'Phone, source device ID, and destination device ID are required.' };
    }
    let serverResult = null;
    if (superAdminSession?.accessToken) {
      try {
        serverResult = await transferDeviceWithServer({
          tenantPhone: phone,
          fromDeviceId,
          toDeviceId,
          toDeviceName,
          initiatedBy,
          reason,
          authToken: superAdminSession.accessToken,
          adminPasscode: superAdminSession.passcode || MASTER_ADMIN_PASSCODE
        });
      } catch {}
    }

    const src = devicesRegistry.find((d) => d.device_id === fromDeviceId);
    const nowIso = new Date().toISOString();
    const updatedDevices = [
      {
        device_id: toDeviceId,
        tenant_phone: phone,
        shop_name: src?.shop_name || tenants.find((t) => t.phone === phone)?.shopName || 'Boutique',
        device_name: toDeviceName,
        platform: 'web',
        public_key: 'ECDSA-P256-KEY-v1',
        status: src?.status === 'trial' ? 'trial' : 'active',
        plan_tier: src?.plan_tier || '1_month',
        expires_at: src?.expires_at || new Date(Date.now() + 30 * 86_400_000).toISOString(),
        last_verified_at: nowIso
      },
      ...devicesRegistry.map((d) =>
        d.device_id === fromDeviceId ? { ...d, status: 'transferred', updated_at: nowIso } : d
      )
    ];
    setDevicesRegistry(updatedDevices);
    autoSave('boutique_admin_devices_v1', updatedDevices);

    const transferEntry = {
      id: `trf_${Date.now()}`,
      tenant_phone: phone,
      from_device_id: fromDeviceId,
      to_device_id: toDeviceId,
      initiated_by: initiatedBy,
      reason,
      created_at: nowIso
    };
    const nextTransfers = [transferEntry, ...deviceTransfers];
    setDeviceTransfers(nextTransfers);
    autoSave('boutique_admin_transfers_v1', nextTransfers);

    appendLocalSecurityAudit({
      event_type: 'DEVICE_TRANSFERRED',
      severity: 'info',
      tenant_phone: phone,
      device_id: toDeviceId,
      details: { from_device_id: fromDeviceId, to_device_id: toDeviceId, reason }
    });
    return { success: true, license: serverResult?.license || null };
  };

  const adminUpdateSubscriptionPricing = async (updatedRows) => {
    const normalized = (Array.isArray(updatedRows) ? updatedRows : [updatedRows]).map((row) => {
      const price = Math.max(1, Number(row.price_etb) || 500);
      const months = Math.max(1, Number(row.duration_months) || 1);
      const eff = Math.round(price / months);
      return {
        ...row,
        price_etb: price,
        effective_monthly_etb: eff,
        effective_monthly_label: `${eff} ETB/mo`,
        updated_at: new Date().toISOString()
      };
    });

    setSubscriptionPricing(normalized);
    autoSave('boutique_dynamic_pricing_v1', normalized);

    if (superAdminSession?.accessToken) {
      try {
        await fetch(getApiUrl('/api/pricing'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${superAdminSession.accessToken}`,
            'x-admin-passcode': superAdminSession.passcode || MASTER_ADMIN_PASSCODE
          },
          body: JSON.stringify({ pricing: normalized })
        });
      } catch {}
    }

    appendLocalSecurityAudit({
      event_type: 'PRICING_UPDATED',
      severity: 'info',
      details: { tiers: normalized.map((n) => `${n.plan_tier}:${n.price_etb}`) }
    });
    return { success: true, pricing: normalized };
  };

  const adminApprovePayment = (phone, wipeDemoData = true, customDays = null, submissionId = null) => {
    const target = tenants.find((t) => t.phone === phone);
    if (!target) return false;

    // Use selected plan days if available, otherwise customDays or default 30 days
    const planDays = customDays || target.pendingPayment?.planDays || 30;
    const planAmount = target.pendingPayment?.amount || SUBSCRIPTION_MONTHLY_FEE_ETB;
    const planId = target.pendingPayment?.planId || (planDays >= 730 ? '2_years' : planDays >= 365 ? '1_year' : planDays >= 180 ? '6_months' : planDays >= 90 ? '3_months' : '1_month');
    const planName = target.pendingPayment?.planName || (planDays >= 730 ? '2 Years' : planDays >= 365 ? '1 Year' : planDays >= 180 ? '6 Months' : planDays >= 90 ? '3 Months' : '1 Month');

    // Extend days from now, or add to existing active subscription
    const currentTime = Date.now();
    const existingEnd = target.subscriptionEndsAt ? new Date(target.subscriptionEndsAt).getTime() : currentTime;
    const baseTime = Math.max(currentTime, existingEnd);
    const newSubscriptionEndsAt = new Date(baseTime + planDays * 86400000).toISOString();

    const txId = target.pendingPayment?.txId || `TB-MANUAL-${Math.floor(1000 + Math.random() * 9000)}`;

    const paymentRecord = {
      id: `pay_${Date.now()}`,
      txId,
      amount: planAmount,
      planId,
      planName,
      approvedAt: new Date().toISOString(),
      periodDays: planDays,
      receiptImage: target.pendingPayment?.receiptImage || null
    };

    if (wipeDemoData) {
      // Clear demo products & sales cleanly
      autoSave(`tenant_${phone}_products`, []);
      autoSave(`tenant_${phone}_transactions`, []);
      autoSave(`tenant_${phone}_expenses`, []);
      autoSave(`tenant_${phone}_adjustments`, []);
    }

    const isFirstMonthDeal =
      (paymentRecord.planId === '1_month' && paymentRecord.amount === 400) ||
      paymentRecord.planId === '1_month_promo';

    // Apply Tier Capabilities dynamically based on purchased tier
    const tier = SUBSCRIPTION_TIERS[planId] || SUBSCRIPTION_TIERS['1_month'];

    const updated = tenants.map((t) => {
      if (t.phone === phone) {
        const approved = {
          ...t,
          status: 'active_paid',
          activePlanName: planName,
          plan_tier: planId,
          planTier: planId,
          max_devices: tier.maxDevices,
          maxDevices: tier.maxDevices,
          max_cashier_accounts: tier.maxCashierAccounts,
          maxCashierAccounts: tier.maxCashierAccounts,
          has_custom_receipt_branding: tier.customReceiptBranding,
          hasCustomReceiptBranding: tier.customReceiptBranding,
          backup_frequency: tier.backupFrequency,
          backupFrequency: tier.backupFrequency,
          vip_support_channel: tier.supportTier,
          vipSupportChannel: tier.supportTier,
          has_used_first_month_discount: true,
          hasUsedFirstMonthDiscount: true,
          subscriptionEndsAt: newSubscriptionEndsAt,
          isDemoDataWiped: wipeDemoData ? true : t.isDemoDataWiped,
          pendingPayment: null,
          paymentHistory: [paymentRecord, ...(t.paymentHistory || [])]
        };
        // Issue encrypted local license token
        issueLicenseToken(approved);
        return approved;
      }
      return t;
    });

    // Check if this tenant was referred and this is their first paid activation
    const refCode = target.referred_by_code || target.referredByCode;
    const isFirstPaidActivation = !target.paymentHistory || target.paymentHistory.length === 0;

    let finalUpdated = updated;

    if (refCode && isFirstPaidActivation) {
      finalUpdated = updated.map((t) => {
        const matchesRefCode =
          (t.referral_code && t.referral_code === refCode) ||
          (t.referralCode && t.referralCode === refCode);
        if (matchesRefCode) {
          const refCurTime = Date.now();
          const refExistingEnd = t.subscriptionEndsAt ? new Date(t.subscriptionEndsAt).getTime() : refCurTime;
          const refBaseTime = Math.max(refCurTime, refExistingEnd);
          const refNewSubscriptionEndsAt = new Date(refBaseTime + 30 * 86400000).toISOString();

          return {
            ...t,
            status: t.status === 'expired_locked' ? 'active_paid' : t.status,
            subscriptionEndsAt: refNewSubscriptionEndsAt,
            referral_credits_count: (t.referral_credits_count || t.referralCreditsCount || 0) + 1,
            referralCreditsCount: (t.referralCreditsCount || t.referral_credits_count || 0) + 1,
            lastReferralReward: {
              date: new Date().toISOString(),
              fromShop: target.shopName,
              daysAdded: 30
            }
          };
        }
        return t;
      });
    }

    publishRegistryUpdate(finalUpdated);

    // Update paymentSubmissions list
    const updatedSubmissions = paymentSubmissions.map((s) => {
      const isTarget = (submissionId && s.id === submissionId) || s.telebirr_tx_id === txId || (s.phone === phone && s.status === 'pending');
      if (isTarget) {
        const approvedSub = {
          ...s,
          status: 'approved',
          updated_at: new Date().toISOString()
        };
        supabaseSync.updatePaymentSubmissionStatus(s.id, 'approved');
        return approvedSub;
      }
      return s;
    });
    setPaymentSubmissions(updatedSubmissions);
    autoSave('boutique_payment_submissions_v1', updatedSubmissions);

    syncEngine.broadcast({ type: 'TENANT_STATUS_UPDATED', phone, status: 'active_paid' });
    return {
      success: true,
      telegramUrl: getTelegramApprovalShareUrl(target, paymentRecord, newSubscriptionEndsAt)
    };
  };

  const adminRejectPayment = (phone, reason, submissionId = null) => {
    const rejectMsg =
      reason ||
      'Payment Rejected (Incorrect Transaction ID or Wrong Amount). Please submit a valid Telebirr screen or payment.';

    const updated = tenants.map((t) => {
      if (t.phone === phone) {
        const isExpired = t.trialEndsAt && new Date(t.trialEndsAt).getTime() < Date.now();
        return {
          ...t,
          status: isExpired ? 'expired_locked' : 'trial',
          pendingPayment: {
            ...(t.pendingPayment || {}),
            status: 'rejected',
            rejectionReason: rejectMsg
          }
        };
      }
      return t;
    });

    publishRegistryUpdate(updated);

    // Update paymentSubmissions
    const updatedSubmissions = paymentSubmissions.map((s) => {
      const isTarget = (submissionId && s.id === submissionId) || (s.phone === phone && s.status === 'pending');
      if (isTarget) {
        const rejectedSub = {
          ...s,
          status: 'rejected',
          rejection_reason: rejectMsg,
          updated_at: new Date().toISOString()
        };
        supabaseSync.updatePaymentSubmissionStatus(s.id, 'rejected', rejectMsg);
        return rejectedSub;
      }
      return s;
    });
    setPaymentSubmissions(updatedSubmissions);
    autoSave('boutique_payment_submissions_v1', updatedSubmissions);

    syncEngine.broadcast({ type: 'TENANT_STATUS_UPDATED', phone, status: 'rejected', reason: rejectMsg });
    return true;
  };

  const adminAdjustSubscription = (phone, deltaDays) => {
    const delta = Number(deltaDays) || 0;
    const currentTime = Date.now();
    const updated = tenants.map((t) => {
      if (t.phone === phone) {
        let currentExpiryTime;
        if (t.status === 'active_paid' && t.subscriptionEndsAt) {
          currentExpiryTime = new Date(t.subscriptionEndsAt).getTime();
        } else if (t.trialEndsAt) {
          currentExpiryTime = new Date(t.trialEndsAt).getTime();
        } else {
          currentExpiryTime = currentTime;
        }

        const base = delta > 0 ? Math.max(currentTime, currentExpiryTime) : currentExpiryTime;
        const newExpiryTime = base + delta * 86400000;
        const isExpired = newExpiryTime <= currentTime;
        const newStatus = isExpired ? 'expired_locked' : 'active_paid';

        const adjusted = {
          ...t,
          status: newStatus,
          has_used_first_month_discount:
            newStatus === 'active_paid' ? true : Boolean(t.has_used_first_month_discount || t.hasUsedFirstMonthDiscount),
          hasUsedFirstMonthDiscount:
            newStatus === 'active_paid' ? true : Boolean(t.hasUsedFirstMonthDiscount || t.has_used_first_month_discount),
          trialEndsAt: isExpired ? new Date(newExpiryTime).toISOString() : t.trialEndsAt,
          subscriptionEndsAt: new Date(newExpiryTime).toISOString()
        };

        if (newStatus === 'active_paid') {
          issueLicenseToken(adjusted);
        }

        return adjusted;
      }
      return t;
    });

    publishRegistryUpdate(updated);
    syncEngine.broadcast({ type: 'TENANT_STATUS_UPDATED', phone, deltaDays: delta });
  };

  const adminExtendSubscription = (phone, days = 30) => {
    adminAdjustSubscription(phone, days);
  };

  const adminExtendTrial = (phone, days = 7) => {
    const currentTime = Date.now();
    const updated = tenants.map((t) => {
      if (t.phone === phone) {
        const existing = t.trialEndsAt ? new Date(t.trialEndsAt).getTime() : currentTime;
        const base = Math.max(currentTime, existing);
        return {
          ...t,
          status: 'trial',
          trialEndsAt: new Date(base + days * 86400000).toISOString()
        };
      }
      return t;
    });
    publishRegistryUpdate(updated);
    syncEngine.broadcast({ type: 'TENANT_STATUS_UPDATED', phone });
  };

  const adminSetTenantStatus = (phone, newStatus) => {
    const updated = tenants.map((t) => (t.phone === phone ? { ...t, status: newStatus } : t));
    publishRegistryUpdate(updated);
    syncEngine.broadcast({ type: 'TENANT_STATUS_UPDATED', phone, status: newStatus });
  };

  const adminWipeTenantData = (phone) => {
    autoSave(`tenant_${phone}_products_v1`, []);
    autoSave(`tenant_${phone}_transactions_v1`, []);
    autoSave(`tenant_${phone}_expenses_v1`, []);
    autoSave(`tenant_${phone}_adjustments_v1`, []);
    const updated = tenants.map((t) => (t.phone === phone ? { ...t, isDemoDataWiped: true } : t));
    publishRegistryUpdate(updated);
    syncEngine.broadcast({ type: 'DATA_WIPED', phone });
  };

  const adminResetTenantDemo = (phone) => {
    autoSave(`tenant_${phone}_products_v1`, INITIAL_PRODUCTS);
    autoSave(`tenant_${phone}_transactions_v1`, INITIAL_TRANSACTIONS);
    autoSave(`tenant_${phone}_expenses_v1`, INITIAL_EXPENSES);
    autoSave(`tenant_${phone}_adjustments_v1`, INITIAL_ADJUSTMENTS);
    autoSave(`tenant_${phone}_suppliers_v1`, INITIAL_SUPPLIERS);
    const updated = tenants.map((t) => (t.phone === phone ? { ...t, isDemoDataWiped: false } : t));
    publishRegistryUpdate(updated);
    syncEngine.broadcast({ type: 'DEMO_RESTORED', phone });
  };

  const adminDeleteTenant = (phone) => {
    const updated = tenants.filter((t) => t.phone !== phone);
    if (currentTenantPhone === phone) {
      setCurrentTenantPhone(null);
    }
    publishRegistryUpdate(updated);
  };

  const adminCreateTenant = ({
    shopName,
    ownerName,
    phone,
    pin = '1234',
    status = 'active_paid',
    planTier = '1_month',
    durationDays = 30
  }) => {
    const cleanPhone = String(phone || '').trim();
    if (!cleanPhone || !String(shopName || '').trim() || !String(ownerName || '').trim()) {
      return { success: false, message: 'Shop name, owner name, and phone are required.' };
    }
    if (tenants.some((t) => t.phone === cleanPhone)) {
      return { success: false, message: `A boutique with phone ${cleanPhone} already exists.` };
    }

    const days = Math.max(1, Number(durationDays) || (status === 'trial' ? 7 : 30));
    const nowIso = new Date().toISOString();
    const expiryIso = new Date(Date.now() + days * 86400000).toISOString();
    const refCode = generateReferralCode(shopName);
    const tierLabel =
      subscriptionPricing.find((p) => p.plan_tier === planTier)?.label ||
      (status === 'trial' ? '7-Day Free Trial' : '1 Month');

    const newTenant = {
      id: `tenant_${cleanPhone}`,
      phone: cleanPhone,
      shopName: String(shopName).trim(),
      ownerName: String(ownerName).trim(),
      pin: String(pin || '1234').trim() || '1234',
      cashierPin: '5678',
      cashierName: 'Cashier',
      cashierPermissions: { canAddStock: false, canRecordDebt: false, canViewStock: false },
      status,
      planTier: status === 'trial' ? 'trial' : planTier,
      plan_tier: status === 'trial' ? 'trial' : planTier,
      activePlanName: tierLabel,
      isBlocked: false,
      blockReason: null,
      has_used_first_month_discount: status === 'active_paid',
      hasUsedFirstMonthDiscount: status === 'active_paid',
      referral_code: refCode,
      referralCode: refCode,
      referred_by_code: null,
      referredByCode: null,
      referral_credits_count: 0,
      referralCreditsCount: 0,
      createdAt: nowIso,
      trialEndsAt: status === 'trial' ? expiryIso : nowIso,
      subscriptionEndsAt: status === 'active_paid' ? expiryIso : null,
      isDemoDataWiped: false,
      pendingPayment: null,
      paymentHistory: []
    };

    autoSave(`tenant_${cleanPhone}_products_v1`, getCleanTrialProducts());
    autoSave(`tenant_${cleanPhone}_suppliers_v1`, INITIAL_SUPPLIERS);
    autoSave(`tenant_${cleanPhone}_transactions_v1`, []);
    autoSave(`tenant_${cleanPhone}_expenses_v1`, []);
    autoSave(`tenant_${cleanPhone}_adjustments_v1`, []);
    autoSave(`tenant_${cleanPhone}_rent_v1`, { rentAmount: 15000, rentDueDay: 25, autoLogRent: true });

    const updated = [newTenant, ...tenants];
    publishRegistryUpdate(updated);
    if (status === 'active_paid') {
      issueLicenseToken(newTenant);
    }
    syncEngine.broadcast({ type: 'TENANT_REGISTERED', phone: cleanPhone });
    appendLocalSecurityAudit({
      event_type: 'ADMIN_TENANT_CREATED',
      severity: 'info',
      tenant_phone: cleanPhone,
      details: { shopName: newTenant.shopName, status, planTier, days }
    });
    return { success: true, tenant: newTenant };
  };

  const updateStoreReceiptSettings = ({ storeLocation, enableVatTax }) => {
    if (!currentTenantPhone) return;
    const updated = tenants.map((t) =>
      t.phone === currentTenantPhone
        ? {
            ...t,
            storeLocation: storeLocation !== undefined ? storeLocation : t.storeLocation || 'Addis Ababa, Ethiopia',
            enableVatTax: enableVatTax !== undefined ? Boolean(enableVatTax) : Boolean(t.enableVatTax)
          }
        : t
    );
    publishRegistryUpdate(updated);
  };

  const openStealthAdmin = () => {
    window.location.hash = '#ops-console-master';
    setViewRoute('admin');
  };

  const closeStealthAdmin = () => {
    window.location.hash = '';
    setViewRoute('shop');
  };

  const getReferralStats = (tenant = currentTenant) => {
    if (!tenant) return { referralCode: '', referralLink: '', referredCount: 0, freeMonthsEarned: 0, referredShops: [] };
    const code = tenant.referral_code || tenant.referralCode || generateReferralCode(tenant.shopName);
    const domain = typeof window !== 'undefined' ? window.location.origin : 'https://boutiquepos.pro.et';
    const referralLink = `${domain}?ref=${code}`;

    const referredShops = tenants.filter((t) => {
      const match =
        (t.referred_by_code && t.referred_by_code === code) ||
        (t.referredByCode && t.referredByCode === code);
      return match && t.phone !== tenant.phone;
    });

    const credits = tenant.referral_credits_count !== undefined
      ? tenant.referral_credits_count
      : (tenant.referralCreditsCount || 0);

    return {
      referralCode: code,
      referralLink,
      referredCount: referredShops.length,
      freeMonthsEarned: credits,
      referredShops
    };
  };

  const getTelegramReferralShareUrl = (tenant = currentTenant) => {
    const stats = getReferralStats(tenant);
    const text = `ሰላም! የልጆች ልብስና ጫማ መሸጫ ሱቅዎን በBoutiquePOS Cloud ዘመናዊ ያድርጉ።\n\nበስልክዎ ብቻ ፎቶ አንስተው ዕቃዎችን ይመዝግቡ፣ በዕድሜና ሳይዝ የሸጡትን፣ የካሽና ቴሌብር ገቢን፣ እንዲሁም የደንበኛ ዕዳን ያለ ባርኮድ ስካነር በቀላሉ ይቆጣጠሩ!\n\nበኔ ግብዣ ሊንክ ሲመዘገቡ የ7-ቀን ነጻ ሙከራ ያገኛሉ:\n${stats.referralLink}`;
    return `https://t.me/share/url?url=${encodeURIComponent(stats.referralLink)}&text=${encodeURIComponent(text)}`;
  };

  // Module 1: Pre-filled Telegram Approval Confirmation Share URL
  const getTelegramApprovalShareUrl = (tenant, paymentRecord, expiryDateIso) => {
    const dateFormatted = new Date(expiryDateIso).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    const text = `ሰላም ${tenant.shopName || tenant.ownerName}፣ የ${paymentRecord.amount} ብር የቴሌብር ክፍያዎ (Tx: ${paymentRecord.txId}) ተረጋግጧል! 🎉\n\nየ${paymentRecord.planName} የቡቲክ ፖስ ክላውድ (BoutiquePOS Cloud) አገልግሎትዎ ገቢር ሆኗል (እስከ ${dateFormatted})።\n\nየሱቅ መግቢያዎ ክፍት ነው፣ መልካም የስራና የሽያጭ ጊዜ ይሁንልዎ!\nhttps://boutiquepos.pro.et`;
    return `https://t.me/share/url?url=${encodeURIComponent('https://boutiquepos.pro.et')}&text=${encodeURIComponent(text)}`;
  };

  // Module 2: Expiring Trial / Renewal Telegram Follow-up Share URL
  const getTelegramRenewalReminderUrl = (tenant, remainingDays, isTrial) => {
    let text = '';
    if (isTrial) {
      text = `ሰላም ${tenant.ownerName} (${tenant.shopName})፣ የ7-ቀን ነጻ የBoutiquePOS የሙከራ ጊዜዎ ${remainingDays <= 0 ? 'ተጠናቋል' : `በ${remainingDays} ቀናት ውስጥ ይጠናቀቃል`}!\n\n🎁 የመጀመሪያ ወርዎን በ50% ቅናሽ (በ400 ብር ብቻ) በማደስ የሱቅዎን ሽያጭና ክምችት ያለ መቆራረጥ ያስቀጥሉ።\n\nበቴሌብር 0904023737 (Natnael) ከከፈሉ በኋላ የትራንዛክሽን ቁጥሩን በሲስተሙ ያስገቡ ወይም በቴሌግራም @Boutiquepos_et ያነጋግሩን!`;
    } else {
      text = `ሰላም ${tenant.ownerName} (${tenant.shopName})፣ የBoutiquePOS ወርሃዊ አገልግሎትዎ ${remainingDays <= 0 ? 'ተጠናቋል' : `በ${remainingDays} ቀናት ውስጥ ይጠናቀቃል`}።\n\nየሽያጭና የክምችት ስራዎ እንዳይቋረጥ እባክዎ በቴሌብር 0904023737 (Natnael) በማደስ የትራንዛክሽን ቁጥሩን ያስገቡ።\nለማንኛውም እገዛ በቴሌግራም @Boutiquepos_et ያነጋግሩን!`;
    }
    return `https://t.me/share/url?url=${encodeURIComponent('https://boutiquepos.pro.et')}&text=${encodeURIComponent(text)}`;
  };

  // Module 4: Global Announcements Controller Actions
  const createAnnouncement = ({ message_am, message_en, is_active = true }) => {
    const newAnn = {
      id: `ann_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      message_am: message_am.trim(),
      message_en: message_en.trim(),
      is_active: Boolean(is_active),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    const updated = [newAnn, ...systemAnnouncements];
    setSystemAnnouncements(updated);
    autoSave('boutique_system_announcements_v1', updated);
    supabaseSync.publishAnnouncement(newAnn, updated);
    return newAnn;
  };

  const toggleAnnouncementActive = (id) => {
    const updated = systemAnnouncements.map((a) => {
      if (a.id === id) {
        const next = { ...a, is_active: !a.is_active, updated_at: new Date().toISOString() };
        supabaseSync.publishAnnouncement(next, updated);
        return next;
      }
      return a;
    });
    setSystemAnnouncements(updated);
    autoSave('boutique_system_announcements_v1', updated);
  };

  const deleteAnnouncement = (id) => {
    const updated = systemAnnouncements.filter((a) => a.id !== id);
    setSystemAnnouncements(updated);
    autoSave('boutique_system_announcements_v1', updated);
    supabaseSync.deleteAnnouncement(id, updated);
  };

  const activeAnnouncement = useMemo(() => {
    return systemAnnouncements.find((a) => a.is_active === true) || null;
  }, [systemAnnouncements]);

  return (
    <TenantContext.Provider
      value={{
        tenants,
        currentTenant,
        currentTenantPhone,
        isPaywallLocked,
        trialDaysRemaining,
        subscriptionDaysRemaining,
        // Selective Online-Gated Lifecycle & Anti-Tamper License State
        isOnline,
        licenseAccess,
        isClockTampered,
        isTrialOffline,
        is3DayWarning,
        warningMessage,
        recordActivity: () => recordOfflineActivity(currentTenantPhone),
        clearTamperOnline: () => clearTamperFlagOnline(currentTenantPhone),
        getPendingSyncCount: () => getPendingSyncCount(currentTenantPhone),
        flushSyncQueue: (cb) => flushOfflineSyncQueue(currentTenantPhone, cb),
        viewRoute,
        setViewRoute,
        paymentModalOpen,
        setPaymentModalOpen,
        referralModalOpen,
        setReferralModalOpen,
        getReferralStats,
        getTelegramReferralShareUrl,
        getTelegramApprovalShareUrl,
        getTelegramRenewalReminderUrl,
        // Module 1 & 4 Admin Additions
        paymentSubmissions,
        systemAnnouncements,
        activeAnnouncement,
        createAnnouncement,
        toggleAnnouncementActive,
        deleteAnnouncement,
        // Partner View & Activation State
        isPartnerView,
        activationPromptOpen,
        setActivationPromptOpen,
        getPartnerViewLink: (phone) => syncEngine.getPartnerViewLink(phone || currentTenant?.phone),
        // Auth actions
        loginTenant,
        registerTenant,
        logoutTenant,
        switchTenant,
        // Tier 2 PIN Lock State & Actions
        isPinUnlocked,
        unlockWithPin,
        lockCounter,
        currentRole,
        isOwnerMode,
        isCashierMode,
        updateCashierPin,
        updateCashierSettings,
        updateStoreReceiptSettings,
        updateOwnerPin,
        verifyOwnerPin,
        switchToOwnerMode,
        switchToCashierMode,
        // Payment & Subscription actions
        subscriptionPricing,
        subscriptionPlans: getSubscriptionPlans(currentTenant, paymentSubmissions, subscriptionPricing),
        getSubscriptionPlans: (tArg, subArg) =>
          getSubscriptionPlans(tArg || currentTenant, subArg || paymentSubmissions, subscriptionPricing),
        hasTenantUsedWelcomeDiscount,
        getTenantActivePlan,
        submitTelebirrPayment,
        // Device & Cryptographic License State
        currentDeviceId: getOrCreateDeviceId(),
        signedLicenseStatus,
        activateDeviceWithServer,
        refreshLicenseWithServer,
        // Supabase Cloud State
        supabaseStatus,
        supabaseTablesReady,
        supabaseSync,
        // Super Admin Console (Dual-Factor + Part 2 Operations)
        isMasterAdminAuthenticated,
        superAdminSession,
        devicesRegistry,
        licensesRegistry,
        deviceTransfers,
        securityAuditLogs,
        refreshAdminDashboardData,
        adminLogin,
        adminLoginWithSupabase,
        adminLogout,
        adminApprovePayment,
        adminVerifyAndExtendDeviceLicense,
        adminExtendDevice,
        adminRevokeDevice,
        adminTransferDeviceLicense,
        adminUpdateSubscriptionPricing,
        adminRejectPayment,
        adminAdjustSubscription,
        adminExtendSubscription,
        adminExtendTrial,
        adminSetTenantStatus,
        adminWipeTenantData,
        adminResetTenantDemo,
        adminCreateTenant,
        adminDeleteTenant,
        adminToggleBlockTenant,
        openStealthAdmin,
        closeStealthAdmin
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant() {
  const context = useContext(TenantContext);
  if (!context) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
}
