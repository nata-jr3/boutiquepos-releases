/**
 * Pure Retail POS Calculation, Stock Integrity & Payment Settlement Engine
 * Zero React/DOM dependencies so it runs atomically in runtime & unit tests.
 */

export function roundMoney(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export function computeLineFinalPrice(item) {
  const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
  const qty = Math.max(0, Number(item.quantity) || 0);
  const lineGross = roundMoney(unitPrice * qty);

  const dType = item.discountType === 'percent' ? 'percent' : 'fixed';
  const dVal = Math.max(0, Number(item.discountValue) || 0);

  let discountAmount = 0;
  if (dVal > 0 && lineGross > 0) {
    discountAmount =
      dType === 'percent'
        ? roundMoney((lineGross * Math.min(100, dVal)) / 100)
        : roundMoney(Math.min(lineGross, dVal));
  }

  return {
    lineGross,
    discountAmount,
    lineNet: roundMoney(Math.max(0, lineGross - discountAmount))
  };
}

export function computeCartTotals({
  items = [],
  cartDiscountType = 'fixed',
  cartDiscountValue = 0,
  taxEnabled = false
}) {
  let rawSubtotal = 0;
  let lineDiscountsTotal = 0;
  let totalCost = 0;
  let itemCount = 0;

  const lineBreakdown = (items || []).map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const cost = Math.max(0, Number(item.costPrice) || 0);
    const { lineGross, discountAmount, lineNet } = computeLineFinalPrice(item);

    rawSubtotal += lineGross;
    lineDiscountsTotal += discountAmount;
    totalCost += cost * qty;
    itemCount += qty;

    return {
      ...item,
      lineGross,
      lineDiscountAmount: discountAmount,
      lineNet
    };
  });

  rawSubtotal = roundMoney(rawSubtotal);
  lineDiscountsTotal = roundMoney(lineDiscountsTotal);
  totalCost = roundMoney(totalCost);

  const afterLineDiscounts = roundMoney(Math.max(0, rawSubtotal - lineDiscountsTotal));
  const cType = cartDiscountType === 'percent' ? 'percent' : 'fixed';
  const cVal = Math.max(0, Number(cartDiscountValue) || 0);

  let cartDiscountAmount = 0;
  if (cVal > 0 && afterLineDiscounts > 0) {
    cartDiscountAmount =
      cType === 'percent'
        ? roundMoney((afterLineDiscounts * Math.min(100, cVal)) / 100)
        : roundMoney(Math.min(afterLineDiscounts, cVal));
  }

  const subtotal = roundMoney(Math.max(0, afterLineDiscounts - cartDiscountAmount));
  const totalDiscounts = roundMoney(lineDiscountsTotal + cartDiscountAmount);
  const taxRate = taxEnabled ? 0.15 : 0;
  const taxAmount = roundMoney(subtotal * taxRate);
  const totalRevenue = roundMoney(subtotal + taxAmount);
  const totalProfit = roundMoney(subtotal - totalCost);

  return {
    itemCount,
    rawSubtotal,
    lineDiscountsTotal,
    cartDiscountAmount,
    totalDiscounts,
    subtotal,
    taxRate,
    taxAmount,
    totalRevenue,
    totalCost,
    totalProfit,
    lineBreakdown
  };
}

/**
 * Validate cart against live product stock and compute atomic post-sale product list.
 * Never permits negative stock unless allowNegativeStock === true (explicitly authorized).
 */
export function validateAndComputeStockDeduction(
  products = [],
  cartItems = [],
  { allowNegativeStock = false, soldAtIso = new Date().toISOString() } = {}
) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return { ok: false, error: 'Cart is empty', updatedProducts: products };
  }

  // Aggregate total requested qty per (productId, size)
  const requiredByKey = new Map();
  for (const item of cartItems) {
    const qty = Number(item.quantity) || 0;
    if (qty <= 0) {
      return {
        ok: false,
        error: `Invalid quantity for "${item.name || 'Item'}"`,
        updatedProducts: products
      };
    }
    const key = `${item.productId}___${item.size}`;
    const existing = requiredByKey.get(key) || {
      productId: item.productId,
      size: item.size,
      name: item.name,
      qty: 0
    };
    existing.qty += qty;
    requiredByKey.set(key, existing);
  }

  const overridesUsed = [];
  for (const req of requiredByKey.values()) {
    const prod = products.find((p) => p.id === req.productId);
    if (!prod) {
      return {
        ok: false,
        error: `Product "${req.name || req.productId}" no longer exists in catalog.`,
        updatedProducts: products
      };
    }
    const currentStock = Number(prod.sizes?.[req.size]) || 0;
    if (req.qty > currentStock && !allowNegativeStock) {
      return {
        ok: false,
        error: `Cannot complete: Size ${req.size} of "${prod.name}" only has ${currentStock} left.`,
        shortfall: {
          productId: req.productId,
          productName: prod.name,
          size: req.size,
          requested: req.qty,
          available: currentStock
        },
        updatedProducts: products
      };
    }
    if (req.qty > currentStock && allowNegativeStock) {
      overridesUsed.push({
        productId: req.productId,
        productName: prod.name,
        size: req.size,
        requested: req.qty,
        previousStock: currentStock,
        resultingStock: currentStock - req.qty
      });
    }
  }

  const updatedProducts = products.map((prod) => {
    const prodItems = cartItems.filter((c) => c.productId === prod.id);
    if (prodItems.length === 0) return prod;

    const updatedSizes = { ...(prod.sizes || {}) };
    for (const item of prodItems) {
      const current = Number(updatedSizes[item.size]) || 0;
      const next = current - (Number(item.quantity) || 0);
      updatedSizes[item.size] = allowNegativeStock ? next : Math.max(0, next);
    }

    return {
      ...prod,
      sizes: updatedSizes,
      lastSoldAt: soldAtIso
    };
  });

  return {
    ok: true,
    updatedProducts,
    overridesUsed
  };
}

/**
 * Restore returned quantity back to product size inventory cleanly.
 */
export function applyReturnToProducts(products = [], { productId, size, quantity }) {
  const qty = Math.max(0, Number(quantity) || 0);
  if (qty <= 0) return products;
  return products.map((prod) => {
    if (prod.id !== productId) return prod;
    const current = Number(prod.sizes?.[size]) || 0;
    return {
      ...prod,
      sizes: {
        ...(prod.sizes || {}),
        [size]: current + qty
      }
    };
  });
}

/**
 * Atomic size exchange validation & stock swap.
 */
export function applyExchangeToProducts(
  products = [],
  { productId, oldSize, newSize, quantity = 1 }
) {
  const qty = Math.max(1, Number(quantity) || 1);
  const prod = products.find((p) => p.id === productId);
  if (!prod) {
    return { ok: false, error: 'Product not found', updatedProducts: products };
  }
  const availableNewStock = Number(prod.sizes?.[newSize]) || 0;
  if (availableNewStock < qty) {
    return {
      ok: false,
      error: `Cannot exchange: Target Size ${newSize} only has ${availableNewStock} in stock.`,
      updatedProducts: products
    };
  }

  const updatedProducts = products.map((p) => {
    if (p.id !== productId) return p;
    const oldStock = Number(p.sizes?.[oldSize]) || 0;
    const newStock = Number(p.sizes?.[newSize]) || 0;
    return {
      ...p,
      sizes: {
        ...(p.sizes || {}),
        [oldSize]: oldStock + qty,
        [newSize]: Math.max(0, newStock - qty)
      }
    };
  });

  return { ok: true, updatedProducts };
}

/**
 * Compute payment settlement across single tender, credit/partial credit, or multi-tender split payments.
 */
export function computePaymentSettlement({
  totalRevenue = 0,
  paymentMethod = 'cash',
  customerDetails = {},
  nowIso = new Date().toISOString()
}) {
  const due = roundMoney(Math.max(0, Number(totalRevenue) || 0));

  // Multi-Tender Split Payment
  if (paymentMethod === 'split') {
    const rawTenders = Array.isArray(customerDetails.splitTenders)
      ? customerDetails.splitTenders
      : [];
    const cleanedTenders = rawTenders
      .map((t) => ({
        method: t.method,
        amount: roundMoney(Math.max(0, Number(t.amount) || 0))
      }))
      .filter((t) => t.method && t.amount > 0);

    const tenderedImmediate = roundMoney(
      cleanedTenders.reduce((acc, t) => acc + t.amount, 0)
    );
    const paidAmount = roundMoney(Math.min(due, tenderedImmediate));
    const debtAmount = roundMoney(Math.max(0, due - paidAmount));
    const changeAmount = roundMoney(Math.max(0, tenderedImmediate - due));
    const isPaid = debtAmount === 0;

    const repayments =
      debtAmount > 0
        ? cleanedTenders.map((t, idx) => ({
            id: `rep_${Date.now()}_${idx}`,
            amount: roundMoney(Math.min(due, t.amount)),
            method: t.method,
            timestamp: nowIso,
            note: 'Split downpayment at checkout'
          }))
        : [];

    return {
      ok: true,
      paymentMethod: 'split',
      splitTenders: cleanedTenders,
      paidAmount,
      debtAmount,
      isPaid,
      amountReceived: tenderedImmediate,
      changeAmount,
      downpaymentMethod: cleanedTenders[0]?.method || null,
      repayments
    };
  }

  // Credit / Partial Credit Sale
  if (paymentMethod === 'credit') {
    const downpaymentMethod = customerDetails.downpaymentMethod || 'cash';
    const paidNow = roundMoney(
      Math.min(due, Math.max(0, Number(customerDetails.paidNow) || 0))
    );
    const debtAmount = roundMoney(Math.max(0, due - paidNow));
    const isPaid = debtAmount === 0;
    const repayments = [];

    if (paidNow > 0) {
      repayments.push({
        id: `rep_${Date.now()}`,
        amount: paidNow,
        method: downpaymentMethod,
        timestamp: nowIso,
        note: 'Downpayment at checkout'
      });
    }

    return {
      ok: true,
      paymentMethod: 'credit',
      splitTenders:
        paidNow > 0 ? [{ method: downpaymentMethod, amount: paidNow }] : [],
      paidAmount: paidNow,
      debtAmount,
      isPaid,
      amountReceived: paidNow,
      changeAmount: 0,
      downpaymentMethod: paidNow > 0 ? downpaymentMethod : null,
      repayments
    };
  }

  // Standard Single-Tender Paid Sale (Cash / Telebirr / CBE Birr)
  const parsedReceived = Number(customerDetails.amountReceived);
  const amountReceived =
    Number.isFinite(parsedReceived) && parsedReceived >= due
      ? roundMoney(parsedReceived)
      : due;
  const changeAmount = roundMoney(Math.max(0, amountReceived - due));

  return {
    ok: true,
    paymentMethod,
    splitTenders: [{ method: paymentMethod, amount: due }],
    paidAmount: due,
    debtAmount: 0,
    isPaid: true,
    amountReceived,
    changeAmount,
    downpaymentMethod: null,
    repayments: []
  };
}
