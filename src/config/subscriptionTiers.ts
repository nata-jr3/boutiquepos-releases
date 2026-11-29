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
    label: 'First Month Welcome Deal',
    priceETB: 400,
    durationMonths: 1,
    maxDevices: 1,
    maxCashierAccounts: 0,
    customReceiptBranding: false,
    backupFrequency: 'standard',
    supportTier: 'standard',
    discountBadge: '50% OFF Welcome Gift'
  },
  '3_months': {
    label: '3 Months (Quarterly)',
    priceETB: 2000,
    durationMonths: 3,
    maxDevices: 1,
    maxCashierAccounts: 0,
    customReceiptBranding: false,
    backupFrequency: 'standard',
    supportTier: 'standard',
    discountBadge: 'Save 400 Birr'
  },
  '6_months': {
    label: '6 Months (Half-Year)',
    priceETB: 4000,
    durationMonths: 6,
    maxDevices: 2,
    maxCashierAccounts: 1,
    customReceiptBranding: false,
    backupFrequency: 'multi_device',
    supportTier: 'vip_telegram',
    discountBadge: 'Save 800 Birr'
  },
  '1_year': {
    label: '1 Year (Annual)',
    priceETB: 8000,
    durationMonths: 12,
    maxDevices: 3,
    maxCashierAccounts: 2,
    customReceiptBranding: false,
    backupFrequency: 'automated_daily',
    supportTier: 'priority_vip_telegram',
    discountBadge: 'Save 1,600 Birr'
  },
  '2_years': {
    label: '2 Years (Ultimate)',
    priceETB: 16000,
    durationMonths: 24,
    maxDevices: 999,
    maxCashierAccounts: 999,
    customReceiptBranding: true,
    backupFrequency: 'realtime_instant',
    supportTier: 'dedicated_vip_phone',
    discountBadge: 'Save 3,200 Birr'
  }
};
