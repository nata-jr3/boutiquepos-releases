export const CATEGORIES = {
  CLOTHES: 'clothes',
  SHOES: 'shoes',
  BLANKETS: 'blankets',
  PARTY: 'party'
};

export const CATEGORY_LABELS = {
  [CATEGORIES.CLOTHES]: 'Clothes & Sets',
  [CATEGORIES.SHOES]: 'Kids Shoes',
  [CATEGORIES.BLANKETS]: 'Baby Blankets',
  [CATEGORIES.PARTY]: 'Birthday & Party'
};

export const SET_TYPES = [
  'Single Piece',
  '2-pc Set',
  '3-pc Set',
  '4-pc Set',
  '5-pc Set'
];

export const SIZES_BY_CATEGORY = {
  [CATEGORIES.CLOTHES]: [
    '0-3M',
    '3-6M',
    '6-12M',
    '1-2Y',
    '2-3Y',
    '3-4Y',
    '4-5Y',
    '6-8Y',
    '9-12Y'
  ],
  [CATEGORIES.SHOES]: Array.from({ length: 17 }, (_, i) => String(20 + i)), // 20 to 36
  [CATEGORIES.BLANKETS]: [
    'Crib / Small',
    'Medium',
    'Large / Double'
  ],
  [CATEGORIES.PARTY]: [
    'Standard Pack'
  ]
};

export const PAYMENT_METHODS = {
  CASH: 'cash',
  TELEBIRR: 'telebirr',
  CBE_BIRR: 'cbe',
  CREDIT: 'credit',
  SPLIT: 'split'
};

export const PAYMENT_METHOD_CONFIG = {
  [PAYMENT_METHODS.CASH]: {
    label: 'Cash',
    subLabel: 'Physical Birr',
    color: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    icon: 'Banknote'
  },
  [PAYMENT_METHODS.TELEBIRR]: {
    label: 'Telebirr',
    subLabel: 'Instant Mobile',
    color: 'bg-sky-600 hover:bg-sky-700 text-white',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    icon: 'Smartphone'
  },
  [PAYMENT_METHODS.CBE_BIRR]: {
    label: 'CBE Birr',
    subLabel: 'CBE Mobile / App',
    color: 'bg-purple-700 hover:bg-purple-800 text-white',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
    icon: 'Building2'
  },
  [PAYMENT_METHODS.CREDIT]: {
    label: 'Partial / Full Credit',
    subLabel: 'Customer Debt (Idda)',
    color: 'bg-amber-600 hover:bg-amber-700 text-white',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    icon: 'UserCheck'
  },
  [PAYMENT_METHODS.SPLIT]: {
    label: 'Split Payment',
    subLabel: '2+ Payment Channels',
    color: 'bg-boutique-700 hover:bg-boutique-800 text-white',
    badgeClass: 'bg-boutique-100 text-boutique-900 border-boutique-300',
    icon: 'Layers'
  }
};

export const EXPENSE_CATEGORIES = [
  {
    id: 'transport',
    label: 'Transport / Hamali',
    icon: 'Truck',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
    description: 'Cart carriers, bajaj, taxi, cargo freight'
  },
  {
    id: 'packaging',
    label: 'Plastic Bags / Packaging',
    icon: 'ShoppingBag',
    badgeClass: 'bg-pink-100 text-pink-900 border-pink-200',
    description: 'Boutique festal, gift wrapping, ribbons'
  },
  {
    id: 'utilities',
    label: 'Shop Utilities / Rent',
    icon: 'Building2',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-200',
    description: 'Mall rent share, electricity, security guard'
  },
  {
    id: 'personal',
    label: 'Personal / Other',
    icon: 'Coffee',
    badgeClass: 'bg-stone-100 text-stone-900 border-stone-200',
    description: 'Lunch, macchiato/coffee, store maintenance'
  }
];

export const ADJUSTMENT_REASONS = [
  { id: 'damaged', label: 'Damaged / Stained', color: 'text-red-700 bg-red-100 border-red-200' },
  { id: 'recount', label: 'Physical Recount', color: 'text-blue-700 bg-blue-100 border-blue-200' },
  { id: 'personal', label: 'Personal Use / Gift', color: 'text-purple-700 bg-purple-100 border-purple-200' }
];

export function formatETB(amount) {
  const num = Number(amount) || 0;
  return `${num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  })} ETB`;
}

export function formatProfitMargin(sellPrice, costPrice) {
  const sell = Number(sellPrice) || 0;
  const cost = Number(costPrice) || 0;
  const profit = sell - cost;
  const marginPercent = cost > 0 ? Math.round((profit / cost) * 100) : 100;
  return {
    profit,
    marginPercent,
    isLoss: profit < 0,
    isBreakEven: profit === 0,
    isHighProfit: marginPercent >= 40
  };
}
