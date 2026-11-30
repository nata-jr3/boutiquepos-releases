/**
 * Thermal POS Receipt Utilities:
 * 1. Pure-JS Code128B Barcode Generator (crisp scannable SVG bars for receipt IDs)
 * 2. 2-Year Hardware Printing Gate check (`plan_tier === '2_years'`)
 * 3. ESC/POS Byte Formatter + Web Bluetooth / Desktop Thermal Print driver
 */

import { isCapacitor } from './platformBridge';

// Standard Code128B encoding patterns (bar/space widths summing to 11 modules each; stop has 13)
const CODE128_PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112'
];

/**
 * Encode ASCII text using Code128B into bar rectangles for crisp SVG rendering
 */
export function encodeCode128B(rawText) {
  const safeText = String(rawText || '20261129001')
    .replace(/[^\x20-\x7E]/g, '')
    .slice(0, 24) || '0000';

  const codes = [104]; // Start Code B
  let checksum = 104;

  for (let i = 0; i < safeText.length; i++) {
    const code = safeText.charCodeAt(i) - 32;
    const bounded = code >= 0 && code <= 94 ? code : 16; // fallback '0'
    codes.push(bounded);
    checksum += bounded * (i + 1);
  }

  codes.push(checksum % 103);
  codes.push(106); // Stop pattern

  const rects = [];
  let x = 0;
  for (const c of codes) {
    const pattern = CODE128_PATTERNS[c] || CODE128_PATTERNS[0];
    for (let j = 0; j < pattern.length; j++) {
      const width = Number(pattern[j]);
      if (j % 2 === 0) {
        rects.push({ x, width });
      }
      x += width;
    }
  }

  return { rects, totalWidth: x };
}

/**
 * Extract numeric barcode value from receipt number (e.g. "#POS-20261129-001" -> "20261129001")
 */
export function getReceiptBarcodeValue(receiptNumber, timestamp) {
  const digits = String(receiptNumber || '').replace(/[^0-9]/g, '');
  if (digits.length >= 6) return digits;
  const d = timestamp ? new Date(timestamp) : new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `${ymd}${digits.padStart(3, '0')}`;
}

/**
 * Hardware Thermal Printer Gate: strictly unlocked on 2-Year Plan ('2_years')
 */
export function canPrintThermalReceipt(tenant) {
  if (!tenant) return false;
  if (tenant.status === 'expired_locked' || tenant.is_blocked) return false;
  const tier = String(tenant.plan_tier || tenant.planTier || '').toLowerCase().trim();
  return tier === '2_years' || tier === '2years' || tier === '2-years';
}

/**
 * Build 58mm ESC/POS command byte array for Bluetooth / USB thermal printers
 */
export function buildEscPosReceiptBytes({
  storeName,
  storeLocation,
  storePhone,
  receiptNumber,
  formattedDate,
  dateTimeText,
  cashierName,
  customerName,
  items,
  discountTotal = 0,
  subtotal,
  taxAmount,
  totalAmount,
  paymentLabel,
  paymentMethodLabel,
  splitTenders = [],
  amountReceived,
  changeAmount,
  barcodeValue
}) {
  const displayDate = formattedDate || dateTimeText || new Date().toLocaleString();
  const displayPaymentLabel = paymentLabel || paymentMethodLabel || 'Cash';
  const encoder = new TextEncoder();
  const chunks = [];
  const push = (...bytes) => chunks.push(new Uint8Array(bytes));
  const line = (txt = '') => chunks.push(encoder.encode(`${txt}\n`));

  const padPair = (left, right, width = 32) => {
    const l = String(left);
    const r = String(right);
    const spaces = Math.max(1, width - l.length - r.length);
    return l + ' '.repeat(spaces) + r;
  };

  push(0x1b, 0x40); // ESC @ Initialize
  push(0x1b, 0x61, 0x01); // Center
  push(0x1b, 0x45, 0x01); // Bold ON
  line(String(storeName || 'Boutique Store').slice(0, 32));
  push(0x1b, 0x45, 0x00); // Bold OFF
  if (storeLocation) line(storeLocation.slice(0, 32));
  if (storePhone) line(storePhone.slice(0, 32));
  line('--------------------------------');

  push(0x1b, 0x61, 0x00); // Left align
  line(`Receipt No: #${receiptNumber}`);
  line(`Date: ${displayDate}`);
  line(`Cashier: ${cashierName}`);
  line('--------------------------------');
  line('Qty Item           Price   Total');

  (items || []).forEach((it) => {
    const qty = String(it.quantity || 1);
    const name = `${it.name || it.productName || 'Item'}${it.size ? ` (${it.size})` : ''}`.slice(0, 14);
    const unit = Math.round(Number(it.price ?? it.soldPrice ?? it.unitPrice ?? 0));
    const tot = unit * Number(it.quantity || 1);
    const left = `${qty.padEnd(3)} ${name.padEnd(14)}`;
    const right = `${String(unit).padStart(5)} ${String(tot).padStart(7)}`;
    line(`${left} ${right}`.slice(0, 32));
  });

  line('--------------------------------');
  if (Number(discountTotal) > 0) {
    line(padPair('Discounts:', `-${Number(discountTotal).toLocaleString()} Br`));
  }
  line(padPair('Subtotal:', `${Number(subtotal).toLocaleString()} Br`));
  if (Number(taxAmount) > 0) {
    line(padPair('Tax (15%):', `${Number(taxAmount).toLocaleString()} Br`));
  }
  push(0x1b, 0x45, 0x01); // Bold
  line(padPair('TOTAL:', `${Number(totalAmount).toLocaleString()} ETB`));
  push(0x1b, 0x45, 0x00);
  line('--------------------------------');
  if (customerName) {
    line(`Customer: ${String(customerName).slice(0, 22)}`);
  }
  line(padPair('Payment Method:', displayPaymentLabel));
  if (Array.isArray(splitTenders) && splitTenders.length > 1) {
    splitTenders.forEach((t) => {
      line(padPair(` - ${t.method}:`, `${Number(t.amount).toLocaleString()} Br`));
    });
  }
  line(padPair('Amount Received:', `${Number(amountReceived).toLocaleString()} Br`));
  line(padPair('Change:', `${Number(changeAmount).toLocaleString()} Br`));
  line('');
  push(0x1b, 0x61, 0x01); // Center
  line('Thank you for shopping with us!');

  // Code128 Barcode via GS k 73 (Code128)
  if (barcodeValue) {
    const codeData = encoder.encode(`{B${barcodeValue}`);
    push(0x1d, 0x68, 50); // Height = 50 dots
    push(0x1d, 0x77, 2); // Width = 2
    push(0x1d, 0x48, 2); // HRI below barcode
    push(0x1d, 0x6b, 73, codeData.length);
    chunks.push(codeData);
  }

  line('');
  line('Visit us again!');
  line('');
  line('');
  push(0x1d, 0x56, 0x41, 0x03); // Partial paper cut

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/**
 * Print thermal receipt via Bluetooth BLE (Android 2-Year Plan) or clean 58mm/80mm System Print (Windows / Fallback)
 */
export async function printThermalReceipt(receiptPayload) {
  // Attempt Bluetooth ESC/POS thermal printing on Android Capacitor or BLE-capable browsers when chosen
  if (isCapacitor() && typeof navigator !== 'undefined' && navigator.bluetooth) {
    try {
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          '000018f0-0000-1000-8000-00805f9b34fb',
          '49535343-fe7d-4ae5-8fa9-9fafd205e455',
          'e7810a71-73ae-499d-8c15-faa9aef0c3f2'
        ]
      });

      const server = await device.gatt.connect();
      const services = await server.getPrimaryServices();
      let writableChar = null;

      for (const svc of services) {
        const chars = await svc.getCharacteristics();
        writableChar = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
        if (writableChar) break;
      }

      if (writableChar) {
        const bytes = buildEscPosReceiptBytes(receiptPayload);
        const chunkSize = 20;
        for (let i = 0; i < bytes.length; i += chunkSize) {
          const slice = bytes.slice(i, i + chunkSize);
          if (writableChar.properties.writeWithoutResponse) {
            await writableChar.writeValueWithoutResponse(slice);
          } else {
            await writableChar.writeValue(slice);
          }
        }
        return { ok: true, mode: 'bluetooth' };
      }
    } catch (err) {
      console.debug('Bluetooth print fallback to system print:', err);
    }
  }

  // Windows Desktop / System / Android Print Service with 58mm/80mm @media print thermal sheet
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
    return { ok: true, mode: 'system_print' };
  }

  return { ok: false, message: 'No printer interface available' };
}
