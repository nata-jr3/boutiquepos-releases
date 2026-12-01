/**
 * Central Capability Matrix & Subscription Entitlements Engine
 * 
 * Defines feature gating, device limits, multi-cashier seats, 
 * real-time sync tiers, custom receipt branding, and VIP support levels.
 */

export const SUBSCRIPTION_TIERS = {
  trial: {
    label: '7-Day Free Trial',
    priceETB: 0,
    durationMonths: 0.25,
    maxDevices: 1,
    maxCashierAccounts: 0,
    customReceiptBranding: false,
    backupFrequency: 'standard',
    supportTier: 'standard'
  },
  '1_month_promo': {
    label: '1 Month Starter',
    priceETB: 500,
    durationMonths: 1,
    maxDevices: 1,
    maxCashierAccounts: 0,
    customReceiptBranding: false,
    backupFrequency: 'standard',
    supportTier: 'standard',
    discountBadge: '500 ETB/mo'
  },
  '1_month': {
    label: '1 Month Standard',
    priceETB: 500,
    durationMonths: 1,
    maxDevices: 1,
    maxCashierAccounts: 0,
    customReceiptBranding: false,
    backupFrequency: 'standard',
    supportTier: 'standard',
    discountBadge: '500 ETB/mo'
  },
  '3_months': {
    label: '3 Months (Quarterly)',
    priceETB: 1200,
    durationMonths: 3,
    maxDevices: 1,
    maxCashierAccounts: 0,
    customReceiptBranding: false,
    backupFrequency: 'standard',
    supportTier: 'standard',
    discountBadge: '400 ETB/mo • Save 300 ETB'
  },
  '6_months': {
    label: '6 Months (Half-Year)',
    priceETB: 2100,
    durationMonths: 6,
    maxDevices: 2,
    maxCashierAccounts: 1,
    customReceiptBranding: false,
    backupFrequency: 'local_device_export',
    backupType: 'One-Tap Local Device Backup File (.bpos)',
    supportTier: 'vip_telegram',
    discountBadge: '350 ETB/mo • Save 900 ETB'
  },
  '1_year': {
    label: '1 Year (Annual)',
    priceETB: 3600,
    durationMonths: 12,
    maxDevices: 3,
    maxCashierAccounts: 2,
    customReceiptBranding: false,
    backupFrequency: 'automated_local_snapshot',
    backupType: 'Automated Daily Local Device Snapshot Export',
    supportTier: 'priority_vip_telegram',
    discountBadge: '300 ETB/mo • Save 2,400 ETB'
  },
  '2_years': {
    label: '2 Years (Ultimate)',
    priceETB: 6000,
    durationMonths: 24,
    maxDevices: 999,
    maxCashierAccounts: 999,
    customReceiptBranding: true,
    thermalPrinterSupport: true,
    backupFrequency: 'local_multi_register',
    backupType: 'Instant Multi-Cashier Local Register & Custom Receipt Branding',
    supportTier: 'dedicated_vip_phone',
    discountBadge: '250 ETB/mo • Save 6,000 ETB'
  }
};

/**
 * Retrieve TierCapabilities for a tenant or plan tier key
 */
export function getTierCapabilities(planTierOrTenant) {
  if (!planTierOrTenant) return SUBSCRIPTION_TIERS.trial;

  let key = 'trial';
  if (typeof planTierOrTenant === 'string') {
    key = planTierOrTenant.toLowerCase().trim();
  } else if (typeof planTierOrTenant === 'object') {
    key = (
      planTierOrTenant.plan_tier ||
      planTierOrTenant.planTier ||
      planTierOrTenant.pendingPayment?.planId ||
      (planTierOrTenant.paymentHistory && planTierOrTenant.paymentHistory[0]?.planId) ||
      (planTierOrTenant.status === 'trial' ? 'trial' : '1_month')
    );
  }

  // Normalize key variants
  if (key === '1month' || key === '1-month') key = '1_month';
  if (key === '1_month_promo' || key === 'promo_1_month') key = '1_month_promo';
  if (key === '3months' || key === '3-months') key = '3_months';
  if (key === '6months' || key === '6-months') key = '6_months';
  if (key === '1year' || key === '1-year' || key === 'annual') key = '1_year';
  if (key === '2years' || key === '2-years' || key === 'ultimate') key = '2_years';

  return SUBSCRIPTION_TIERS[key] || SUBSCRIPTION_TIERS.trial;
}

/**
 * Check if tenant has access to custom receipt branding (2 Years / Ultimate plan only)
 */
export function canAccessCustomReceiptBranding(tenant) {
  if (!tenant) return false;
  if (tenant.has_custom_receipt_branding || tenant.hasCustomReceiptBranding) return true;
  const caps = getTierCapabilities(tenant);
  return Boolean(caps.customReceiptBranding);
}

/**
 * Maximum authorized devices allowed
 */
export function getMaxDevicesAllowed(tenant) {
  if (!tenant) return 1;
  if (tenant.max_devices || tenant.maxDevices) {
    return Number(tenant.max_devices || tenant.maxDevices);
  }
  return getTierCapabilities(tenant).maxDevices;
}

/**
 * Maximum staff cashier accounts allowed
 */
export function getMaxCashierAccounts(tenant) {
  if (!tenant) return 0;
  if (tenant.max_cashier_accounts !== undefined || tenant.maxCashierAccounts !== undefined) {
    return Number(tenant.max_cashier_accounts ?? tenant.maxCashierAccounts);
  }
  return getTierCapabilities(tenant).maxCashierAccounts;
}

/**
 * Cloud backup & real-time sync frequency tier
 */
export function getBackupFrequency(tenant) {
  if (!tenant) return 'standard';
  if (tenant.backup_frequency || tenant.backupFrequency) {
    return tenant.backup_frequency || tenant.backupFrequency;
  }
  return getTierCapabilities(tenant).backupFrequency;
}

/**
 * VIP Customer Support Tier
 */
export function getSupportTier(tenant) {
  if (!tenant) return 'standard';
  if (tenant.vip_support_channel || tenant.vipSupportChannel) {
    return tenant.vip_support_channel || tenant.vipSupportChannel;
  }
  return getTierCapabilities(tenant).supportTier;
}

/**
 * User-facing VIP Support details and links
 */
export function getVipSupportDetails(tenant) {
  const tier = getSupportTier(tenant);
  switch (tier) {
    case 'dedicated_vip_phone':
      return {
        tier: 'dedicated_vip_phone',
        badge: '👑 24/7 DEDICATED VIP PHONE & TELEGRAM',
        badgeColor: 'bg-purple-100 text-purple-900 border-purple-300',
        contactText: 'Direct VIP Line: 0904023737 (Natnael) & Priority @Boutiquepos_et',
        phoneUrl: 'tel:0904023737',
        telegramUrl: 'https://t.me/Boutiquepos_et',
        telegramChannelUrl: 'https://t.me/BoutiqueposET',
        isVip: true,
        priority: 1
      };
    case 'priority_vip_telegram':
      return {
        tier: 'priority_vip_telegram',
        badge: '⚡ 1-YEAR PRIORITY VIP QUEUE',
        badgeColor: 'bg-amber-100 text-amber-900 border-amber-300',
        contactText: 'Priority VIP Telegram Support: @Boutiquepos_et',
        telegramUrl: 'https://t.me/Boutiquepos_et',
        telegramChannelUrl: 'https://t.me/BoutiqueposET',
        isVip: true,
        priority: 2
      };
    case 'vip_telegram':
      return {
        tier: 'vip_telegram',
        badge: '✨ 6-MONTH VIP TELEGRAM DESK',
        badgeColor: 'bg-sky-100 text-sky-900 border-sky-300',
        contactText: 'VIP Telegram Support Desk: @Boutiquepos_et',
        telegramUrl: 'https://t.me/Boutiquepos_et',
        telegramChannelUrl: 'https://t.me/BoutiqueposET',
        isVip: true,
        priority: 3
      };
    default:
      return {
        tier: 'standard',
        badge: 'Standard Support',
        badgeColor: 'bg-stone-100 text-stone-700 border-stone-200',
        contactText: 'Customer Telegram Support: @Boutiquepos_et',
        telegramUrl: 'https://t.me/Boutiquepos_et',
        telegramChannelUrl: 'https://t.me/BoutiqueposET',
        isVip: false,
        priority: 4
      };
  }
}
