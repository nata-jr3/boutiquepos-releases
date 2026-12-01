export interface TierCapabilities {
  label: string;
  priceETB: number;
  durationMonths: number;
  maxDevices: number;
  maxCashierAccounts: number;
  customReceiptBranding: boolean;
  backupFrequency: 'standard' | 'multi_device' | 'automated_daily' | 'realtime_instant';
  supportTier: 'standard' | 'vip_telegram' | 'priority_vip_telegram' | 'dedicated_vip_phone';
  discountBadge?: string;
}

export const SUBSCRIPTION_TIERS: Record<string, TierCapabilities> = {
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
    backupFrequency: 'multi_device',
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
    backupFrequency: 'automated_daily',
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
    backupFrequency: 'realtime_instant',
    supportTier: 'dedicated_vip_phone',
    discountBadge: '250 ETB/mo • Save 6,000 ETB'
  }
};
