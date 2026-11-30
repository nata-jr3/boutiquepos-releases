import { describe, it, expect } from 'vitest';
import {
  generateDigitalReceiptText,
  formatPaymentChannel,
  normalizeReceiptNumber
} from '../utils/receiptGenerator';
import {
  canPrintThermalReceipt,
  encodeCode128B,
  getReceiptBarcodeValue,
  buildEscPosReceiptBytes
} from '../utils/thermalPrinter';

describe('Receipt Formatting & Thermal Printer Tier Gating', () => {
  it('formats digital receipt text with customer, split tenders, discounts & VAT', () => {
    const txt = generateDigitalReceiptText({
      storeName: 'Nat Kids Store',
      storeLocation: 'Bole, Addis Ababa',
      storePhone: '0911223344',
      cashierName: 'Tigist',
      customerName: 'Selamawit T.',
      receiptNumber: '#POS-20261130-001',
      timestamp: '2026-11-30T10:30:00Z',
      paymentMethod: 'split',
      splitTenders: [
        { method: 'cash', amount: 1000 },
        { method: 'telebirr', amount: 1070 }
      ],
      items: [
        {
          name: 'Girls Dress',
          size: '2-3Y',
          quantity: 2,
          price: 1000,
          lineDiscountAmount: 200
        }
      ],
      discountTotal: 200,
      subtotal: 1800,
      taxAmount: 270,
      totalAmount: 2070
    });

    expect(txt).toContain('NAT KIDS STORE');
    expect(txt).toContain('Bole, Addis Ababa');
    expect(txt).toContain('#POS-20261130-001');
    expect(txt).toContain('Cashier:* Tigist');
    expect(txt).toContain('Customer:* Selamawit T.');
    expect(txt).toContain('Split Payment');
    expect(txt).toContain('Cash: 1,000 ETB');
    expect(txt).toContain('Telebirr: 1,070 ETB');
    expect(txt).toContain('Discounts: -200 ETB');
    expect(txt).toContain('Tax (15%): 270 ETB');
    expect(txt).toContain('*TOTAL AMOUNT:* 2,070 ETB');
  });

  it('strictly restricts hardware thermal printer access to active 2-year subscribers', () => {
    expect(canPrintThermalReceipt(null)).toBe(false);
    expect(canPrintThermalReceipt({ status: 'trial', plan_tier: 'trial' })).toBe(false);
    expect(canPrintThermalReceipt({ status: 'active_paid', plan_tier: '1_month' })).toBe(false);
    expect(canPrintThermalReceipt({ status: 'active_paid', plan_tier: '6_months' })).toBe(false);
    expect(canPrintThermalReceipt({ status: 'active_paid', plan_tier: '1_year' })).toBe(false);
    expect(canPrintThermalReceipt({ status: 'expired_locked', plan_tier: '2_years' })).toBe(false);
    expect(canPrintThermalReceipt({ status: 'active_paid', plan_tier: '2_years' })).toBe(true);
  });

  it('generates Code128B barcode bars and valid ESC/POS thermal command bytes', () => {
    const code = getReceiptBarcodeValue('#POS-20261130-004', '2026-11-30T10:30:00Z');
    expect(code).toMatch(/^\d+$/);

    const encoded = encodeCode128B(code);
    expect(encoded.rects.length).toBeGreaterThan(10);
    expect(encoded.totalWidth).toBeGreaterThan(50);

    const bytes = buildEscPosReceiptBytes({
      storeName: 'Nat Kids Store',
      storeLocation: 'Addis Ababa',
      storePhone: '0911223344',
      receiptNumber: normalizeReceiptNumber('#POS-20261130-004'),
      dateTimeText: 'Nov 30, 2026 10:30 AM',
      cashierName: 'Owner',
      customerName: 'Abebe',
      items: [{ name: 'Sneakers', size: '30', quantity: 1, price: 1500 }],
      discountTotal: 100,
      subtotal: 1400,
      taxAmount: 0,
      totalAmount: 1400,
      paymentMethodLabel: formatPaymentChannel('split'),
      splitTenders: [
        { method: 'cash', amount: 1000 },
        { method: 'cbe', amount: 400 }
      ],
      amountReceived: 1400,
      changeAmount: 0,
      barcodeValue: code
    });

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(150);
    expect(bytes[0]).toBe(0x1b);
    expect(bytes[1]).toBe(0x40);
  });
});
