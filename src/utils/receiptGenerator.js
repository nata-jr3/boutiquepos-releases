/**
 * Dynamic Digital Receipt Generator (Telegram, Normal Message / SMS & WhatsApp Text Sharing)
 * 
 * Features:
 * - 100% dynamic, plain-text-only (no website links, no internal app links).
 * - Branded dynamically with active store profile (shop name & counter phone).
 * - Compatible with Telegram & WhatsApp bold markdown (*...*).
 * - Generates exact compliant receipt string and one-tap sharing URLs.
 */

/**
 * Format payment channel label into user-facing name
 * @param {string} method - 'cash' | 'telebirr' | 'cbe' | 'credit'
 * @returns {string} 'Cash' | 'Telebirr' | 'CBE Birr' | 'Credit / Idda'
 */
export function formatPaymentChannel(method) {
  if (!method) return 'Cash';
  const m = String(method).toLowerCase().trim();
  if (m === 'cash') return 'Cash';
  if (m === 'telebirr') return 'Telebirr';
  if (m === 'cbe' || m === 'cbe_birr' || m === 'cbe birr') return 'CBE Birr';
  if (m === 'credit' || m === 'idda' || m === 'debt') return 'Credit / Idda';
  if (m === 'split') return 'Split Payment';
  return method;
}

/**
 * Clean & normalize receipt number
 * @param {string|number} receiptNum
 * @returns {string} e.g. "RCP-1001"
 */
export function normalizeReceiptNumber(receiptNum) {
  if (!receiptNum) {
    return `RCP-${Date.now().toString().slice(-4)}`;
  }
  return String(receiptNum).replace(/^#+/, '').trim();
}

/**
 * Generate 100% dynamic plain-text digital receipt string
 * 
 * Exact output structure:
 * 🌸 *${storeName.toUpperCase()}*
 * 📞 Retail Counter: ${storePhone}
 * ------------------------------------
 * 🧾 *Receipt No:* #${receiptNumber}
 * 📅 *Date:* ${formattedDateTime}
 * 💳 *Payment Channel:* ${paymentMethod}
 * ------------------------------------
 * ${cartItems.map(item => `- ${item.name} (${item.size}) ×${item.quantity} = ${(item.price * item.quantity).toLocaleString()} ETB`).join('\n\n')}
 * ------------------------------------
 * *TOTAL AMOUNT:* ${totalAmount.toLocaleString()} ETB
 * 
 * 🌟 *Thank you for shopping with us!*
 * 
 * (If partial payment or credit applies):
 * 💳 Paid: [AmountPaid] ETB | ⚠️ Remaining Balance: [RemainingDebt] ETB
 * 
 * @param {Object} params
 * @param {string} [params.storeName] - Name of the active store
 * @param {string} [params.storePhone] - Counter hotline / phone of active store
 * @param {string|number} [params.receiptNumber] - Sequential or timestamped receipt code
 * @param {string|Date|number} [params.timestamp] - Sale timestamp
 * @param {string} [params.paymentMethod] - Payment channel
 * @param {Array} [params.items] - Cart items / sold items
 * @param {number} [params.totalAmount] - Total transaction amount
 * @param {number} [params.paidAmount] - Paid amount (if credit)
 * @param {number} [params.debtAmount] - Remaining debt balance (if credit)
 * @returns {string} Plain-text markdown formatted receipt
 */
export function generateDigitalReceiptText({
  storeName = 'Boutique Store',
  storeLocation = 'Addis Ababa, Ethiopia',
  storePhone = '',
  cashierName = '',
  customerName = '',
  receiptNumber = '',
  timestamp = null,
  paymentMethod = 'cash',
  splitTenders = [],
  items = [],
  subtotal = null,
  discountTotal = 0,
  taxAmount = 0,
  totalAmount = null,
  amountReceived = null,
  changeAmount = 0,
  paidAmount = null,
  debtAmount = null,
  customReceiptConfig = null
}) {
  const cleanStoreName = (storeName || 'Boutique Store').trim();
  const cleanLocation = (storeLocation || 'Addis Ababa, Ethiopia').trim();
  const cleanStorePhone = (storePhone || '').trim();
  const cleanCashier = (cashierName || '').trim();
  const cleanCustomer = (customerName || '').trim();
  const cleanReceiptNumber = normalizeReceiptNumber(receiptNumber);

  // Formatted Local Date & Time
  const dateObj = timestamp ? new Date(timestamp) : new Date();
  const formattedDateTime = dateObj.toLocaleString();

  // Dynamic Payment Channel
  const paymentChannelLabel = formatPaymentChannel(paymentMethod);

  // Map Cart Items
  const cartItems = (items || []).map((item) => {
    const name = item.name || item.productName || 'Item';
    const size = item.size || 'Standard';
    const quantity = Number(item.quantity) || 1;
    const price = Number(item.price ?? item.soldPrice ?? item.unitPrice ?? 0);
    const disc = Number(item.lineDiscountAmount || 0);
    return { name, size, quantity, price, disc };
  });

  const itemsLines = cartItems
    .map((item) => {
      const gross = item.price * item.quantity;
      const net = Math.max(0, gross - item.disc);
      return item.disc > 0
        ? `- ${item.name} (${item.size}) ×${item.quantity} = ${net.toLocaleString()} ETB (Saved ${item.disc.toLocaleString()} ETB)`
        : `- ${item.name} (${item.size}) ×${item.quantity} = ${gross.toLocaleString()} ETB`;
    })
    .join('\n\n');

  const computedSubtotal =
    subtotal !== null && subtotal !== undefined
      ? Number(subtotal)
      : cartItems.reduce((acc, item) => acc + (item.price * item.quantity - item.disc), 0);

  // Compute Total Amount
  const calculatedTotal =
    totalAmount !== null && totalAmount !== undefined
      ? Number(totalAmount)
      : computedSubtotal + Number(taxAmount || 0);

  // Debt / Credit Note (Optional)
  const isCreditOrDebt =
    String(paymentMethod).toLowerCase().includes('credit') ||
    (debtAmount !== null && debtAmount !== undefined && Number(debtAmount) > 0);

  let debtNoteLine = '';
  if (isCreditOrDebt) {
    const paid = Number(paidAmount || 0);
    const remaining = Number(debtAmount || 0);
    debtNoteLine = `💳 Paid: ${paid.toLocaleString()} ETB | ⚠️ Remaining Balance: ${remaining.toLocaleString()} ETB\n`;
  }

  // Build Output String Template strictly following requirements
  let text = '';
  if (customReceiptConfig?.custom_header && String(customReceiptConfig.custom_header).trim()) {
    text += `✨ *${String(customReceiptConfig.custom_header).trim()}*\n`;
  }
  text += `🌸 *${cleanStoreName.toUpperCase()}*\n`;
  if (cleanLocation) {
    text += `📍 ${cleanLocation}\n`;
  }
  text += `📞 Retail Counter: ${cleanStorePhone}\n`;
  text += `------------------------------------\n`;
  text += `🧾 *Receipt No:* #${cleanReceiptNumber}\n`;
  text += `📅 *Date:* ${formattedDateTime}\n`;
  if (cleanCashier) {
    text += `👤 *Cashier:* ${cleanCashier}\n`;
  }
  if (cleanCustomer) {
    text += `🛍️ *Customer:* ${cleanCustomer}\n`;
  }
  text += `💳 *Payment Method:* ${paymentChannelLabel}\n`;
  if (paymentMethod === 'split' && Array.isArray(splitTenders) && splitTenders.length > 0) {
    text += splitTenders
      .map((t) => `   • ${formatPaymentChannel(t.method)}: ${Number(t.amount).toLocaleString()} ETB`)
      .join('\n') + '\n';
  }
  text += `------------------------------------\n`;
  text += `${itemsLines}\n`;
  text += `------------------------------------\n`;
  if (Number(discountTotal) > 0) {
    text += `Discounts: -${Number(discountTotal).toLocaleString()} ETB\n`;
  }
  if (Number(taxAmount) > 0) {
    text += `Subtotal: ${computedSubtotal.toLocaleString()} ETB\n`;
    text += `Tax (15%): ${Number(taxAmount).toLocaleString()} ETB\n`;
  }
  text += `*TOTAL AMOUNT:* ${calculatedTotal.toLocaleString()} ETB\n`;
  if (!isCreditOrDebt && amountReceived !== null && Number(amountReceived) > calculatedTotal) {
    text += `Amount Received: ${Number(amountReceived).toLocaleString()} ETB\n`;
    text += `Change: ${Number(changeAmount || 0).toLocaleString()} ETB\n`;
  }

  if (debtNoteLine) {
    text += `${debtNoteLine}`;
  }

  text += `\n🌟 *Thank you for shopping with us!*`;

  if (customReceiptConfig?.custom_footer && String(customReceiptConfig.custom_footer).trim()) {
    text += `\n📝 ${String(customReceiptConfig.custom_footer).trim()}`;
  }
  if (customReceiptConfig?.social_links && String(customReceiptConfig.social_links).trim()) {
    text += `\n📱 ${String(customReceiptConfig.social_links).trim()}`;
  }

  return text;
}

/**
 * Generate 1-tap Telegram share URL (plain text only, no url param)
 * @param {string} receiptText
 * @returns {string}
 */
export function getTelegramShareUrl(receiptText) {
  return `https://t.me/share/url?url=&text=${encodeURIComponent(receiptText)}`;
}

/**
 * Generate 1-tap WhatsApp share URL
 * @param {string} receiptText
 * @param {string} [customerPhone]
 * @returns {string}
 */
export function getWhatsAppShareUrl(receiptText, customerPhone = '') {
  const cleanPhone = customerPhone ? String(customerPhone).replace(/[^0-9]/g, '') : '';
  const phoneParam = cleanPhone ? `phone=${cleanPhone}&` : '';
  return `https://api.whatsapp.com/send?${phoneParam}text=${encodeURIComponent(receiptText)}`;
}

/**
 * Generate 1-tap SMS / Normal Message URI
 * @param {string} receiptText
 * @param {string} [customerPhone]
 * @returns {string}
 */
export function getSmsShareUrl(receiptText, customerPhone = '') {
  const cleanPhone = customerPhone ? String(customerPhone).replace(/[^0-9]/g, '') : '';
  return cleanPhone
    ? `sms:${cleanPhone}?body=${encodeURIComponent(receiptText)}`
    : `sms:?body=${encodeURIComponent(receiptText)}`;
}
