/**
 * High-fidelity Telebirr Transaction Confirmation Slip Generator
 * Generates an SVG Data URL resembling the official Telebirr payment receipt
 */

export function createTelebirrReceiptSvg({
  txId = 'TB-8849204A',
  amount = 800,
  payerPhone = '0933445566',
  receiverName = 'Boutique ERP Ethiopia / Natnael T.',
  receiverPhone = '0911002233',
  shopName = 'Meskel Flower Baby Store',
  dateString = '28 Oct 2026, 13:30:15'
}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 680" width="450" height="680" style="background:#F0F7FB; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
    <defs>
      <linearGradient id="tbHeader" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#00AEEF"/>
        <stop offset="100%" stop-color="#0066B3"/>
      </linearGradient>
      <filter id="cardShadow" x="-10%" y="-5%" width="120%" height="115%">
        <feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#000" flood-opacity="0.1"/>
      </filter>
    </defs>

    <!-- Header bar -->
    <rect width="450" height="150" fill="url(#tbHeader)"/>
    <text x="225" y="42" font-size="19" font-weight="900" fill="#FFFFFF" text-anchor="middle" letter-spacing="0.5">telebirr</text>
    <text x="225" y="66" font-size="11" font-weight="600" fill="#E0F2FE" text-anchor="middle">Official Transaction Confirmation</text>

    <!-- Success Badge -->
    <circle cx="225" cy="115" r="32" fill="#FFFFFF" filter="url(#cardShadow)"/>
    <circle cx="225" cy="115" r="26" fill="#10B981"/>
    <!-- Checkmark icon -->
    <path d="M 213 115 L 221 123 L 237 107" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>

    <!-- Main Receipt Card -->
    <rect x="24" y="160" width="402" height="490" rx="20" fill="#FFFFFF" filter="url(#cardShadow)"/>

    <text x="225" y="200" font-size="15" font-weight="800" fill="#0F172A" text-anchor="middle">Transfer Successful</text>
    <text x="225" y="222" font-size="11" font-weight="600" fill="#64748B" text-anchor="middle">${dateString}</text>

    <!-- Amount Large Display -->
    <text x="225" y="274" font-size="34" font-weight="900" fill="#0066B3" text-anchor="middle">${amount.toFixed(2)} <tspan font-size="18" font-weight="700">ETB</tspan></text>

    <!-- Divider Line -->
    <line x1="48" y1="300" x2="402" y2="300" stroke="#E2E8F0" stroke-width="1.5" stroke-dasharray="4,4"/>

    <!-- Transaction Details Table -->
    <g transform="translate(48, 330)">
      <!-- Row 1: Receiver -->
      <text x="0" y="0" font-size="11" font-weight="600" fill="#64748B">Receiver Name</text>
      <text x="354" y="0" font-size="11" font-weight="700" fill="#0F172A" text-anchor="end">${receiverName}</text>

      <!-- Row 2: Receiver Phone -->
      <text x="0" y="32" font-size="11" font-weight="600" fill="#64748B">Merchant Phone</text>
      <text x="354" y="32" font-size="12" font-weight="800" fill="#0F172A" text-anchor="end">${receiverPhone}</text>

      <!-- Row 3: Payer / Shop Name -->
      <text x="0" y="64" font-size="11" font-weight="600" fill="#64748B">Payer Shop</text>
      <text x="354" y="64" font-size="11" font-weight="700" fill="#0F172A" text-anchor="end">${shopName}</text>

      <!-- Row 4: Payer Phone -->
      <text x="0" y="96" font-size="11" font-weight="600" fill="#64748B">Payer Phone</text>
      <text x="354" y="96" font-size="12" font-weight="800" fill="#0F172A" text-anchor="end">${payerPhone}</text>

      <!-- Row 5: Transaction ID -->
      <text x="0" y="128" font-size="11" font-weight="600" fill="#64748B">Transaction ID</text>
      <text x="354" y="128" font-size="12" font-weight="800" fill="#0066B3" text-anchor="end" font-family="monospace">${txId}</text>

      <!-- Row 6: Service / Note -->
      <text x="0" y="160" font-size="11" font-weight="600" fill="#64748B">Purpose</text>
      <text x="354" y="160" font-size="11" font-weight="700" fill="#10B981" text-anchor="end">1-Month Retail SaaS Portal</text>
    </g>

    <!-- Verification Badge Box -->
    <rect x="48" y="525" width="354" height="48" rx="12" fill="#F0FDF4" stroke="#BBF7D0"/>
    <text x="225" y="546" font-size="11" font-weight="700" fill="#15803D" text-anchor="middle">✓ Reconciled with Ethio Telecom telebirr</text>
    <text x="225" y="562" font-size="9" font-weight="600" fill="#4B5563" text-anchor="middle">Manual audit will confirm within 10 minutes</text>

    <!-- Footer Note -->
    <text x="225" y="615" font-size="10" font-weight="600" fill="#94A3B8" text-anchor="middle">Ethio Telecom Telebirr Payment Services</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
