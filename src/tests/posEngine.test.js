import { describe, it, expect } from 'vitest';
import {
  roundMoney,
  computeLineFinalPrice,
  computeCartTotals,
  validateAndComputeStockDeduction,
  applyReturnToProducts,
  applyExchangeToProducts,
  computePaymentSettlement
} from '../utils/posEngine';

describe('posEngine - Totals, Discounts & Tax Math', () => {
  it('computes line-level fixed and percentage discounts accurately without negative totals', () => {
    const fixedLine = computeLineFinalPrice({
      unitPrice: 950,
      quantity: 2,
      discountType: 'fixed',
      discountValue: 100
    });
    expect(fixedLine).toEqual({
      lineGross: 1900,
      discountAmount: 100,
      lineNet: 1800
    });

    const pctLine = computeLineFinalPrice({
      unitPrice: 1000,
      quantity: 1,
      discountType: 'percent',
      discountValue: 25
    });
    expect(pctLine).toEqual({
      lineGross: 1000,
      discountAmount: 250,
      lineNet: 750
    });

    const clamped = computeLineFinalPrice({
      unitPrice: 500,
      quantity: 1,
      discountType: 'fixed',
      discountValue: 9999
    });
    expect(clamped.lineNet).toBe(0);
    expect(clamped.discountAmount).toBe(500);
  });

  it('computes cart-level discounts, 15% VAT tax, and net profit properly', () => {
    const totals = computeCartTotals({
      items: [
        { unitPrice: 1000, costPrice: 600, quantity: 2, discountType: 'fixed', discountValue: 200 },
        { unitPrice: 500, costPrice: 300, quantity: 1, discountType: 'percent', discountValue: 0 }
      ],
      cartDiscountType: 'percent',
      cartDiscountValue: 10,
      taxEnabled: true
    });

    // Raw: 2000 + 500 = 2500
    // Line disc: 200 -> After line disc: 2300
    // Cart disc 10% of 2300 = 230 -> Subtotal: 2070
    // VAT 15% of 2070 = 310.5 -> Grand Total: 2380.5
    // Cost: 600*2 + 300*1 = 1500 -> Profit: 2070 - 1500 = 570
    expect(totals.itemCount).toBe(3);
    expect(totals.rawSubtotal).toBe(2500);
    expect(totals.lineDiscountsTotal).toBe(200);
    expect(totals.cartDiscountAmount).toBe(230);
    expect(totals.totalDiscounts).toBe(430);
    expect(totals.subtotal).toBe(2070);
    expect(totals.taxAmount).toBe(310.5);
    expect(totals.totalRevenue).toBe(2380.5);
    expect(totals.totalCost).toBe(1500);
    expect(totals.totalProfit).toBe(570);
  });
});

describe('posEngine - Stock Deduction, Negative-Stock Guard, Returns & Exchanges', () => {
  const sampleProducts = [
    {
      id: 'prod_1',
      name: 'Cotton Dress',
      sizes: { '1-2Y': 3, '2-3Y': 1 }
    },
    {
      id: 'prod_2',
      name: 'Kids Sneakers',
      sizes: { '28': 2, '29': 0 }
    }
  ];

  it('deducts stock accurately on valid sales and updates lastSoldAt', () => {
    const res = validateAndComputeStockDeduction(
      sampleProducts,
      [
        { productId: 'prod_1', name: 'Cotton Dress', size: '1-2Y', quantity: 2 },
        { productId: 'prod_2', name: 'Kids Sneakers', size: '28', quantity: 1 }
      ],
      { soldAtIso: '2026-11-30T12:00:00Z' }
    );

    expect(res.ok).toBe(true);
    expect(res.updatedProducts[0].sizes['1-2Y']).toBe(1);
    expect(res.updatedProducts[0].lastSoldAt).toBe('2026-11-30T12:00:00Z');
    expect(res.updatedProducts[1].sizes['28']).toBe(1);
  });

  it('never allows negative stock unless explicitly authorized', () => {
    const blocked = validateAndComputeStockDeduction(sampleProducts, [
      { productId: 'prod_1', name: 'Cotton Dress', size: '2-3Y', quantity: 2 }
    ]);
    expect(blocked.ok).toBe(false);
    expect(blocked.shortfall).toEqual({
      productId: 'prod_1',
      productName: 'Cotton Dress',
      size: '2-3Y',
      requested: 2,
      available: 1
    });

    const authorized = validateAndComputeStockDeduction(
      sampleProducts,
      [{ productId: 'prod_1', name: 'Cotton Dress', size: '2-3Y', quantity: 2 }],
      { allowNegativeStock: true }
    );
    expect(authorized.ok).toBe(true);
    expect(authorized.overridesUsed).toHaveLength(1);
    expect(authorized.updatedProducts[0].sizes['2-3Y']).toBe(-1);
  });

  it('restores stock accurately on partial returns and swaps variants on size exchange', () => {
    const afterReturn = applyReturnToProducts(sampleProducts, {
      productId: 'prod_1',
      size: '1-2Y',
      quantity: 2
    });
    expect(afterReturn[0].sizes['1-2Y']).toBe(5);

    const blockedExchange = applyExchangeToProducts(sampleProducts, {
      productId: 'prod_2',
      oldSize: '28',
      newSize: '29',
      quantity: 1
    });
    expect(blockedExchange.ok).toBe(false);

    const validExchange = applyExchangeToProducts(sampleProducts, {
      productId: 'prod_1',
      oldSize: '2-3Y',
      newSize: '1-2Y',
      quantity: 1
    });
    expect(validExchange.ok).toBe(true);
    expect(validExchange.updatedProducts[0].sizes['2-3Y']).toBe(2);
    expect(validExchange.updatedProducts[0].sizes['1-2Y']).toBe(2);
  });
});

describe('posEngine - Cash, Credit & Split Payment Settlement', () => {
  it('computes cash change accurately', () => {
    const res = computePaymentSettlement({
      totalRevenue: 1450,
      paymentMethod: 'cash',
      customerDetails: { amountReceived: 2000 }
    });
    expect(res.paidAmount).toBe(1450);
    expect(res.debtAmount).toBe(0);
    expect(res.amountReceived).toBe(2000);
    expect(res.changeAmount).toBe(550);
    expect(res.isPaid).toBe(true);
  });

  it('computes split payment across Cash + Telebirr + CBE Birr with change or remaining debt', () => {
    const fullSplit = computePaymentSettlement({
      totalRevenue: 2500,
      paymentMethod: 'split',
      customerDetails: {
        splitTenders: [
          { method: 'cash', amount: 1000 },
          { method: 'telebirr', amount: 1000 },
          { method: 'cbe', amount: 600 }
        ]
      }
    });
    expect(fullSplit.isPaid).toBe(true);
    expect(fullSplit.paidAmount).toBe(2500);
    expect(fullSplit.debtAmount).toBe(0);
    expect(fullSplit.changeAmount).toBe(100);
    expect(fullSplit.splitTenders).toHaveLength(3);

    const partialSplit = computePaymentSettlement({
      totalRevenue: 2500,
      paymentMethod: 'split',
      customerDetails: {
        splitTenders: [
          { method: 'cash', amount: 1000 },
          { method: 'telebirr', amount: 500 }
        ]
      }
    });
    expect(partialSplit.isPaid).toBe(false);
    expect(partialSplit.paidAmount).toBe(1500);
    expect(partialSplit.debtAmount).toBe(1000);
    expect(partialSplit.repayments).toHaveLength(2);
  });

  it('computes partial credit (Idda) downpayment and debt balance', () => {
    const credit = computePaymentSettlement({
      totalRevenue: 1800,
      paymentMethod: 'credit',
      customerDetails: {
        paidNow: 600,
        downpaymentMethod: 'telebirr'
      }
    });
    expect(credit.paidAmount).toBe(600);
    expect(credit.debtAmount).toBe(1200);
    expect(credit.isPaid).toBe(false);
    expect(credit.repayments[0].method).toBe('telebirr');
  });

  it('rounds floating point currency safely', () => {
    expect(roundMoney(100.125)).toBe(100.13);
  });
});
