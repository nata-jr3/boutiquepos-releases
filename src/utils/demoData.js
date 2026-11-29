// SVG illustrations designed for children's boutique products
const createSvgThumbnail = (bgColor, iconSvg, label, sub) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
    <defs>
      <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bgColor}" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="${bgColor}" stop-opacity="1"/>
      </linearGradient>
      <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000" flood-opacity="0.12"/>
      </filter>
    </defs>
    <rect width="400" height="400" fill="url(#grad)" rx="32"/>
    <rect x="20" y="20" width="360" height="360" fill="none" stroke="#FFFFFF" stroke-opacity="0.25" stroke-width="2" stroke-dasharray="6,6" rx="24"/>
    
    <!-- Central Icon Artwork -->
    <g transform="translate(200, 175) scale(1.15)" filter="url(#softGlow)">
      ${iconSvg}
    </g>
    
    <!-- Boutique Tag Badge -->
    <rect x="36" y="308" width="328" height="64" rx="16" fill="#FFFFFF" fill-opacity="0.92"/>
    <text x="200" y="334" font-family="-apple-system, system-ui, sans-serif" font-weight="700" font-size="16" fill="#1E293B" text-anchor="middle">${label}</text>
    <text x="200" y="356" font-family="-apple-system, system-ui, sans-serif" font-weight="600" font-size="12" fill="#64748B" text-anchor="middle">${sub}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

// 1. Shein 3-pc Dress Set SVG
export const sheinFloralSvg = createSvgThumbnail(
  '#FCE7F3',
  `<g transform="translate(-50, -50)">
    <path d="M 20 20 Q 50 10 80 20 L 90 40 L 75 45 L 80 85 Q 50 90 20 85 L 25 45 L 10 40 Z" fill="#F43F5E" stroke="#BE123C" stroke-width="2" rx="4"/>
    <circle cx="50" cy="45" r="7" fill="#FEF08A"/>
    <circle cx="50" cy="45" r="3" fill="#EA580C"/>
    <circle cx="35" cy="65" r="6" fill="#FEF08A"/>
    <circle cx="65" cy="65" r="6" fill="#FEF08A"/>
    <path d="M 28 85 L 72 85 L 68 105 Q 50 115 32 105 Z" fill="#FBCFE8" stroke="#DB2777" stroke-width="2"/>
    <ellipse cx="50" cy="5" rx="14" ry="7" fill="#BE123C"/>
    <circle cx="50" cy="5" r="3" fill="#FDE047"/>
  </g>`,
  'Floral Ruffle 3-pc Set',
  'SHEIN BABY BOUTIQUE COLLECTION'
);

// 2. Merkato LED Sneaker SVG
export const merkatoSneakersSvg = createSvgThumbnail(
  '#E0E7FF',
  `<g transform="translate(-60, -40)">
    <path d="M 10 65 Q 40 60 70 65 Q 110 65 120 78 Q 115 88 70 88 Q 20 88 10 80 Z" fill="#FFFFFF" stroke="#4338CA" stroke-width="3"/>
    <rect x="25" y="73" width="70" height="6" rx="3" fill="#38BDF8"/>
    <circle cx="35" cy="76" r="2.5" fill="#FDE047"/>
    <circle cx="55" cy="76" r="2.5" fill="#34D399"/>
    <circle cx="75" cy="76" r="2.5" fill="#F43F5E"/>
    <path d="M 15 65 Q 25 35 45 35 L 65 35 Q 85 45 105 60 L 115 70 Q 70 65 15 65 Z" fill="#6366F1" stroke="#312E81" stroke-width="2"/>
    <path d="M 40 40 L 60 48" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
    <path d="M 45 50 L 68 58" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
  </g>`,
  'Kids LED Chunky Sneakers',
  'MERKATO AL-NUR WHOLESALE'
);

// 3. Baby Blanket SVG
export const sherpaBlanketSvg = createSvgThumbnail(
  '#FEF3C7',
  `<g transform="translate(-50, -45)">
    <rect x="15" y="20" width="70" height="35" rx="8" fill="#FDE68A" stroke="#D97706" stroke-width="2.5"/>
    <rect x="10" y="35" width="80" height="30" rx="8" fill="#FFFBEB" stroke="#D97706" stroke-width="2"/>
    <rect x="5" y="55" width="90" height="35" rx="10" fill="#FEF3C7" stroke="#B45309" stroke-width="2.5"/>
    <path d="M 40 10 C 30 18 35 30 50 25 C 65 30 70 18 60 10 Z" fill="#F59E0B"/>
    <circle cx="50" cy="22" r="4" fill="#B45309"/>
    <path d="M 50 24 L 42 42 M 50 24 L 58 42" stroke="#B45309" stroke-width="3" stroke-linecap="round"/>
  </g>`,
  'CloudSoft Sherpa Blanket',
  'SHEIN LUXE BABY NURSERY'
);

// 4. Birthday Balloons Arch SVG
export const birthdayArchSvg = createSvgThumbnail(
  '#DCFCE7',
  `<g transform="translate(-50, -50)">
    <circle cx="35" cy="40" r="22" fill="#F472B6" stroke="#DB2777" stroke-width="2"/>
    <circle cx="65" cy="42" r="20" fill="#60A5FA" stroke="#2563EB" stroke-width="2"/>
    <circle cx="50" cy="25" r="21" fill="#FBBF24" stroke="#D97706" stroke-width="2"/>
    <circle cx="48" cy="58" r="19" fill="#A78BFA" stroke="#7C3AED" stroke-width="2"/>
    <polygon points="50,5 53,13 62,14 55,20 57,28 50,23 43,28 45,20 38,14 47,13" fill="#F59E0B"/>
    <path d="M 35 62 Q 25 80 35 95" fill="none" stroke="#DB2777" stroke-width="2" stroke-linecap="round"/>
    <path d="M 65 62 Q 75 80 65 95" fill="none" stroke="#2563EB" stroke-width="2" stroke-linecap="round"/>
  </g>`,
  'Pastel Balloon Arch 100-pc',
  'MERKATO BOLE PARTY IMPORTERS'
);

// 5. Deadstock Demo Item SVG: Vintage Plaid Wool Coat (Unsold for 52 days)
export const vintageCoatSvg = createSvgThumbnail(
  '#E2E8F0',
  `<g transform="translate(-50, -50)">
    <path d="M 25 25 L 75 25 L 85 85 L 15 85 Z" fill="#64748B" stroke="#334155" stroke-width="2"/>
    <path d="M 25 25 L 50 50 L 75 25" fill="#CBD5E1" stroke="#334155" stroke-width="2"/>
    <circle cx="50" cy="60" r="3" fill="#0F172A"/>
    <circle cx="50" cy="72" r="3" fill="#0F172A"/>
    <rect x="25" y="45" width="50" height="2" fill="#94A3B8"/>
    <rect x="25" y="65" width="50" height="2" fill="#94A3B8"/>
  </g>`,
  'Vintage Plaid Wool Coat',
  'SHEIN WINTER CLEARANCE'
);

export const INITIAL_SUPPLIERS = [
  {
    id: 'sup_1',
    name: 'Al-Nur Kids Wholesale',
    phone: '+251 91 123 4567',
    shopLocation: 'Tana Mall, 2nd Floor #204, Merkato'
  },
  {
    id: 'sup_2',
    name: 'Bole Party & Toys Importers',
    phone: '+251 91 288 7766',
    shopLocation: 'Dubai Tera Building B, Stall #12'
  },
  {
    id: 'sup_3',
    name: 'Selam Baby Footwear',
    phone: '+251 92 344 5566',
    shopLocation: 'Gojam Berenda Block 4'
  }
];

export const INITIAL_PRODUCTS = [
  {
    id: 'prod_shein_floral_3pc',
    name: 'Floral Ruffle Top & Bloomer 3-pc Set',
    category: 'clothes',
    setType: '3-pc Set',
    sourceType: 'shein',
    batchTag: 'SH-2024-OCT-01',
    supplierId: null,
    supplierName: 'Shein Direct',
    costPrice: 650,
    sellPrice: 1250,
    image: sheinFloralSvg,
    imageOriginalKB: 1450,
    imageCompressedKB: 92,
    sizes: {
      '0-3M': 3,
      '3-6M': 4,
      '6-12M': 5,
      '1-2Y': 2,
      '2-3Y': 3,
      '3-4Y': 0, // Needs restock!
      '4-5Y': 1,
      '6-8Y': 0,
      '9-12Y': 0
    },
    createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
    lastSoldAt: new Date(Date.now() - 3600000 * 3.5).toISOString()
  },
  {
    id: 'prod_merkato_sneaker',
    name: 'LED Breathable Kids Runner Sneakers',
    category: 'shoes',
    setType: null,
    sourceType: 'merkato',
    batchTag: null,
    supplierId: 'sup_1',
    supplierName: 'Al-Nur Kids Wholesale',
    costPrice: 850,
    sellPrice: 1550,
    image: merkatoSneakersSvg,
    imageOriginalKB: 2100,
    imageCompressedKB: 88,
    sizes: {
      '30': 3,
      '31': 2,
      '32': 4,
      '33': 0, // Needs restock!
      '34': 2
    },
    createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
    lastSoldAt: new Date(Date.now() - 3600000 * 2).toISOString()
  },
  {
    id: 'prod_shein_blanket',
    name: 'CloudSoft Double-Layer Sherpa Blanket',
    category: 'blankets',
    setType: null,
    sourceType: 'shein',
    batchTag: 'SH-2024-OCT-01',
    supplierId: null,
    supplierName: 'Shein Direct',
    costPrice: 450,
    sellPrice: 950,
    image: sherpaBlanketSvg,
    imageOriginalKB: 1800,
    imageCompressedKB: 79,
    sizes: {
      'Crib / Small': 5,
      'Medium': 3,
      'Large / Double': 0 // Needs restock!
    },
    createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
    lastSoldAt: new Date(Date.now() - 3600000 * 1).toISOString()
  },
  {
    id: 'prod_party_balloon_arch',
    name: 'Pastel Rainbow Balloon Arch Kit 100pcs',
    category: 'party',
    setType: null,
    sourceType: 'merkato',
    batchTag: null,
    supplierId: 'sup_2',
    supplierName: 'Bole Party & Toys Importers',
    costPrice: 350,
    sellPrice: 750,
    image: birthdayArchSvg,
    imageOriginalKB: 1650,
    imageCompressedKB: 84,
    sizes: {
      'Standard Pack': 12
    },
    createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
    lastSoldAt: new Date(Date.now() - 3600000 * 5).toISOString()
  },
  // Deadstock Demo Item: created 52 days ago, zero sales, receives [Slow Moving] tag
  {
    id: 'prod_shein_plaid_coat_deadstock',
    name: 'Vintage Plaid Wool Toddler Coat',
    category: 'clothes',
    setType: '2-pc Set',
    sourceType: 'shein',
    batchTag: 'SH-2024-AUG-01',
    supplierId: null,
    supplierName: 'Shein Direct',
    costPrice: 550,
    sellPrice: 1150,
    image: vintageCoatSvg,
    imageOriginalKB: 1720,
    imageCompressedKB: 86,
    sizes: {
      '1-2Y': 3,
      '2-3Y': 2,
      '3-4Y': 2
    },
    createdAt: new Date(Date.now() - 52 * 86400000).toISOString(), // 52 days ago!
    lastSoldAt: null, // Zero sales = Deadstock!
    isClearance: false
  }
];

export const INITIAL_TRANSACTIONS = [
  {
    id: 'tx_1001',
    receiptNumber: 'RCP-1001',
    timestamp: new Date(Date.now() - 3600000 * 3.5).toISOString(),
    paymentMethod: 'telebirr',
    customerName: null,
    customerPhone: null,
    items: [
      {
        productId: 'prod_shein_floral_3pc',
        productName: 'Floral Ruffle Top & Bloomer 3-pc Set',
        size: '1-2Y',
        quantity: 1,
        costPrice: 650,
        originalSellPrice: 1250,
        soldPrice: 1200,
        image: sheinFloralSvg
      }
    ],
    totalRevenue: 1200,
    totalCost: 650,
    totalProfit: 550,
    paidAmount: 1200,
    debtAmount: 0,
    isPaid: true,
    repayments: []
  },
  {
    id: 'tx_1002',
    receiptNumber: 'RCP-1002',
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    paymentMethod: 'cash',
    customerName: null,
    customerPhone: null,
    items: [
      {
        productId: 'prod_merkato_sneaker',
        productName: 'LED Breathable Kids Runner Sneakers',
        size: '31',
        quantity: 1,
        costPrice: 850,
        originalSellPrice: 1550,
        soldPrice: 1550,
        image: merkatoSneakersSvg
      }
    ],
    totalRevenue: 1550,
    totalCost: 850,
    totalProfit: 700,
    paidAmount: 1550,
    debtAmount: 0,
    isPaid: true,
    repayments: []
  },
  {
    id: 'tx_1003',
    receiptNumber: 'RCP-1003',
    timestamp: new Date(Date.now() - 3600000 * 1).toISOString(),
    paymentMethod: 'credit',
    customerName: 'Weizero Aster Bekele',
    customerPhone: '0911-889900',
    items: [
      {
        productId: 'prod_shein_blanket',
        productName: 'CloudSoft Double-Layer Sherpa Blanket',
        size: 'Medium',
        quantity: 1,
        costPrice: 450,
        originalSellPrice: 950,
        soldPrice: 950,
        image: sherpaBlanketSvg
      }
    ],
    totalRevenue: 950,
    totalCost: 450,
    totalProfit: 500,
    paidAmount: 400,
    debtAmount: 550,
    downpaymentMethod: 'telebirr',
    isPaid: false,
    repayments: [
      {
        id: 'rep_init_1',
        amount: 400,
        method: 'telebirr',
        timestamp: new Date(Date.now() - 3600000 * 1).toISOString(),
        note: 'Downpayment at checkout'
      }
    ]
  }
];

export const INITIAL_EXPENSES = [
  {
    id: 'exp_1',
    amount: 150,
    category: 'transport',
    note: 'Hamali porter for Shein cartons from Bole cargo',
    paymentMethod: 'cash',
    timestamp: new Date(Date.now() - 3600000 * 4).toISOString()
  },
  {
    id: 'exp_2',
    amount: 80,
    category: 'packaging',
    note: '2 packs pink boutique festal carry bags',
    paymentMethod: 'telebirr',
    timestamp: new Date(Date.now() - 3600000 * 2.5).toISOString()
  }
];

export const INITIAL_ADJUSTMENTS = [
  {
    id: 'adj_1',
    productId: 'prod_shein_floral_3pc',
    productName: 'Floral Ruffle Top & Bloomer 3-pc Set',
    size: '3-4Y',
    delta: -1,
    reason: 'damaged',
    note: 'Stained collar on window display',
    timestamp: new Date(Date.now() - 3600000 * 5).toISOString()
  }
];
