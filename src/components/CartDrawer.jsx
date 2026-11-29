import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import OwnerPinOverrideModal from './OwnerPinOverrideModal';
import {
  X,
  Trash2,
  Plus,
  Minus,
  Tag,
  AlertTriangle,
  TrendingUp,
  User,
  Phone,
  ArrowRight,
  Sparkles,
  ShoppingBag,
  CreditCard,
  Banknote,
  Smartphone,
  Building2,
  Percent,
  Lock
} from 'lucide-react';
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_CONFIG,
  formatETB,
  formatProfitMargin
} from '../utils/constants';
import { playTapSound, playWarningSound, playSuccessChime } from '../utils/sound';
import confetti from 'canvas-confetti';
import { logSecurityEvent, AUDIT_EVENT_TYPES } from '../utils/auditLogger';

export default function CartDrawer() {
  const {
    cart,
    cartItemCount,
    cartTotalRevenue,
    cartTotalCost,
    cartTotalProfit,
    isCartOpen,
    setIsCartOpen,
    removeFromCart,
    updateCartQuantity,
    updateCartPriceOverride,
    clearCart,
    checkout
  } = useStore();

  const { isCashierMode, isOwnerMode, currentTenant } = useTenant();
  const [selectedPayment, setSelectedPayment] = useState(PAYMENT_METHODS.CASH);
  const [showCreditForm, setShowCreditForm] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paidNowAmount, setPaidNowAmount] = useState('0');
  const [cashReceivedInput, setCashReceivedInput] = useState('');
  const [downpaymentMethod, setDownpaymentMethod] = useState(PAYMENT_METHODS.TELEBIRR);
  const [editingPriceKey, setEditingPriceKey] = useState(null);
  const [overrideModalOpen, setOverrideModalOpen] = useState(false);
  const [creditOverrideModalOpen, setCreditOverrideModalOpen] = useState(false);
  const [pendingCreditData, setPendingCreditData] = useState(null);
  const [pendingPriceItemKey, setPendingPriceItemKey] = useState(null);

  const taxEnabled = Boolean(currentTenant?.enableVatTax);
  const vatTaxAmount = taxEnabled ? Math.round(cartTotalRevenue * 0.15 * 100) / 100 : 0;
  const grandTotalDue = Math.round((cartTotalRevenue + vatTaxAmount) * 100) / 100;
  const parsedCashReceived = Number(cashReceivedInput);
  const liveChangeAmount =
    Number.isFinite(parsedCashReceived) && parsedCashReceived > grandTotalDue
      ? Math.round((parsedCashReceived - grandTotalDue) * 100) / 100
      : 0;

  const initiatePriceEdit = (itemId) => {
    if (isCashierMode) {
      setPendingPriceItemKey(itemId);
      setOverrideModalOpen(true);
      logSecurityEvent({
        event_type: AUDIT_EVENT_TYPES.PRICE_OVERRIDE_ATTEMPT,
        details: { itemId, action: 'Cashier initiated price override/discount' },
        items: cart.filter((it) => it.id === itemId),
        tenant_phone: currentTenant?.phone,
        shop_name: currentTenant?.shopName || 'Bole Kids Corner',
        cashier_name: currentTenant?.cashierName ? `Cashier: ${currentTenant.cashierName}` : 'Cashier: Staff',
        device_fingerprint: currentTenant?.deviceFingerprint
      });
      return;
    }
    setEditingPriceKey(itemId);
  };

  const enterCheckoutRef = useRef(null);

  useEffect(() => {
    const onEnterCheckout = () => {
      if (
        isCartOpen &&
        cart.length > 0 &&
        !showCreditForm &&
        !editingPriceKey &&
        !overrideModalOpen &&
        !creditOverrideModalOpen
      ) {
        enterCheckoutRef.current?.();
      }
    };
    const onEsc = () => {
      setOverrideModalOpen(false);
      setCreditOverrideModalOpen(false);
      setShowCreditForm(false);
      setEditingPriceKey(null);
    };
    window.addEventListener('boutiquepos-checkout-enter', onEnterCheckout);
    window.addEventListener('boutiquepos-esc', onEsc);
    return () => {
      window.removeEventListener('boutiquepos-checkout-enter', onEnterCheckout);
      window.removeEventListener('boutiquepos-esc', onEsc);
    };
  }, [isCartOpen, cart.length, showCreditForm, editingPriceKey, overrideModalOpen, creditOverrideModalOpen]);

  if (!isCartOpen) return null;

  const handleCheckoutClick = (paymentMethod) => {
    setSelectedPayment(paymentMethod);
    playTapSound();
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(30);
      } catch {}
    }
    // Payment method particle pop effect
    try {
      confetti({
        particleCount: 20,
        spread: 55,
        origin: { y: 0.88 },
        colors: ['#059669', '#0284c7', '#7c3aed', '#d97706']
      });
    } catch {}

    if (paymentMethod === PAYMENT_METHODS.CREDIT) {
      setShowCreditForm(true);
      setPaidNowAmount('0');
      return;
    }
    const receivedVal =
      paymentMethod === PAYMENT_METHODS.CASH &&
      Number.isFinite(parsedCashReceived) &&
      parsedCashReceived >= grandTotalDue
        ? parsedCashReceived
        : grandTotalDue;
    executeCheckout(paymentMethod, { amountReceived: receivedVal });
  };

  enterCheckoutRef.current = () => {
    const method = selectedPayment === PAYMENT_METHODS.CREDIT ? PAYMENT_METHODS.CASH : selectedPayment;
    handleCheckoutClick(method);
  };

  const executeCheckout = (paymentMethod, customer = {}) => {
    const success = checkout(paymentMethod, customer);
    if (success) {
      playSuccessChime();
      try {
        confetti({
          particleCount: 45,
          spread: 75,
          origin: { y: 0.6 }
        });
      } catch {}
      setShowCreditForm(false);
      setCustomerName('');
      setCustomerPhone('');
      setPaidNowAmount('0');
      setCashReceivedInput('');
    }
  };

  const handleCreditSubmit = (e) => {
    e.preventDefault();
    if (!customerName.trim()) {
      playWarningSound();
      return;
    }

    const paidNum = Math.min(grandTotalDue, Math.max(0, Number(paidNowAmount) || 0));
    const creditPayload = {
      name: customerName.trim(),
      phone: customerPhone.trim() || 'N/A',
      paidNow: paidNum,
      downpaymentMethod: paidNum > 0 ? downpaymentMethod : null
    };

    // Hardened Cashier Debt Issue Lock:
    // Cashiers CANNOT finalize any order marked as Debt without Master Owner PIN
    // unless the owner has explicitly granted canRecordDebt in Cashier Permissions.
    const canCashierRecordDebt = Boolean(currentTenant?.cashierPermissions?.canRecordDebt);
    if (isCashierMode && !canCashierRecordDebt) {
      setPendingCreditData(creditPayload);
      setCreditOverrideModalOpen(true);
      logSecurityEvent({
        event_type: AUDIT_EVENT_TYPES.CREDIT_ISSUE_ATTEMPT,
        details: { customerName: creditPayload.name, remainingDebt: grandTotalDue - paidNum, action: 'Debt sale requires Master Owner PIN authorization' },
        items: cart,
        tenant_phone: currentTenant?.phone,
        shop_name: currentTenant?.shopName || 'Bole Kids Corner',
        cashier_name: currentTenant?.cashierName ? `Cashier: ${currentTenant.cashierName}` : 'Cashier: Staff',
        device_fingerprint: currentTenant?.deviceFingerprint
      });
      return;
    }

    executeCheckout(PAYMENT_METHODS.CREDIT, creditPayload);
  };

  const handleClearCart = () => {
    if (cart.length > 0) {
      logSecurityEvent({
        event_type: AUDIT_EVENT_TYPES.CART_VOIDED,
        details: { totalAmount: cartTotalRevenue, itemCount: cartItemCount },
        items: cart,
        tenant_phone: currentTenant?.phone,
        shop_name: currentTenant?.shopName || 'Bole Kids Corner',
        cashier_name: isOwnerMode ? 'Master Owner' : (currentTenant?.cashierName ? `Cashier: ${currentTenant.cashierName}` : 'Cashier: Staff'),
        device_fingerprint: currentTenant?.deviceFingerprint
      });
    }
    clearCart();
  };

  const setDownpaymentPercent = (percent) => {
    playTapSound();
    const calculated = Math.round((grandTotalDue * percent) / 100);
    setPaidNowAmount(String(calculated));
  };

  const paidNum = Math.min(grandTotalDue, Math.max(0, Number(paidNowAmount) || 0));
  const remainingDebt = Math.max(0, grandTotalDue - paidNum);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center animate-in fade-in duration-150">
      <div
        className="w-full max-w-md bg-white rounded-t-3xl shadow-float flex flex-col max-h-[92vh] overflow-hidden animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Pull Handle & Header */}
        <div className="pt-2 px-5 pb-3 border-b border-stone-200 bg-stone-50/90">
          <div className="w-12 h-1.5 bg-stone-300 rounded-full mx-auto mb-2" />
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ShoppingBag className="w-5 h-5 text-boutique-600" />
              <h2 className="text-base font-extrabold text-stone-900">
                Counter Cart
              </h2>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-boutique-100 text-boutique-800">
                {cartItemCount} {cartItemCount === 1 ? 'item' : 'items'}
              </span>
            </div>
            <div className="flex items-center space-x-2">
              {cart.length > 0 && (
                <button
                  onClick={handleClearCart}
                  className="text-xs text-stone-500 hover:text-red-600 font-semibold px-2 py-1"
                >
                  Clear
                </button>
              )}
              <button
                onClick={() => setIsCartOpen(false)}
                className="w-8 h-8 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center hover:bg-stone-300 active-press transition"
                aria-label="Close cart"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Cart Item List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {cart.length === 0 ? (
            <div className="py-12 text-center text-stone-400 space-y-2">
              <div className="w-14 h-14 bg-stone-100 rounded-full flex items-center justify-center mx-auto text-stone-300">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className="font-bold text-sm text-stone-700">Cart is empty</p>
              <p className="text-xs text-stone-500 max-w-xs mx-auto">
                Tap on any in-stock size pill on the Sell screen to add items directly to checkout.
              </p>
            </div>
          ) : (
            cart.map((item) => {
              const margin = formatProfitMargin(item.unitPrice, item.costPrice);
              const isEditing = editingPriceKey === item.id;

              return (
                <div
                  key={item.id}
                  className="p-3 bg-stone-50 rounded-2xl border border-stone-200 space-y-2.5 transition"
                >
                  {/* Top row: thumbnail, name, delete */}
                  <div className="flex items-start justify-between space-x-2.5">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-13 h-13 rounded-xl object-cover bg-white border border-stone-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-stone-900 text-xs leading-snug truncate">
                        {item.name}
                      </h4>
                      <div className="flex items-center space-x-1.5 mt-0.5">
                        <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-stone-200 text-stone-800">
                          Size {item.size}
                        </span>
                        {item.setType && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-boutique-100 text-boutique-700">
                            {item.setType}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="text-stone-400 hover:text-red-500 p-1 active-press"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Middle row: Stepper & Price Override */}
                  <div className="flex items-center justify-between pt-1 border-t border-stone-200">
                    <div className="flex items-center space-x-1 bg-white rounded-xl border border-stone-300 p-0.5 shadow-2xs">
                      <button
                        onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-600 hover:bg-stone-100 active-press font-bold"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center font-black text-xs text-stone-800">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-600 hover:bg-stone-100 active-press font-bold"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right">
                      {isEditing ? (
                        <div className="flex items-center space-x-1">
                          <input
                            type="number"
                            value={item.unitPrice}
                            onChange={(e) =>
                              updateCartPriceOverride(item.id, e.target.value)
                            }
                            className="w-24 text-right font-black text-xs px-2 py-1 rounded-lg border-2 border-boutique-500 bg-white focus:outline-hidden"
                            autoFocus
                            onBlur={() => setEditingPriceKey(null)}
                          />
                          <button
                            onClick={() => setEditingPriceKey(null)}
                            className="text-[11px] font-bold bg-boutique-600 text-white px-2 py-1 rounded-lg"
                          >
                            OK
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => initiatePriceEdit(item.id)}
                          className="group inline-flex items-center space-x-1 p-1 -m-1 rounded-lg hover:bg-stone-200 transition active-press"
                          title={isCashierMode ? "Price override requires Master Owner PIN" : "Tap to override selling price for discounts / haggling"}
                        >
                          <div className="text-right">
                            <span className="text-xs font-black text-stone-900 group-hover:text-boutique-600">
                              {formatETB(item.unitPrice * item.quantity)}
                            </span>
                            <span className="block text-[10px] text-stone-500">
                              @{formatETB(item.unitPrice)} each
                            </span>
                          </div>
                          {isCashierMode ? (
                            <Lock className="w-3.5 h-3.5 text-stone-400 group-hover:text-amber-600 ml-1" />
                          ) : (
                            <Tag className="w-3.5 h-3.5 text-stone-400 group-hover:text-boutique-600 ml-1" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Real-time Profit Margin Indicator (Owner Only) */}
                  {!isCashierMode && (
                    <div className="flex items-center justify-between text-[11px] pt-1">
                      <span className="text-stone-500">
                        Cost: <span className="font-semibold">{formatETB(item.costPrice)}</span>
                      </span>

                      <div
                        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md font-bold text-[10px] ${
                          margin.isLoss
                            ? 'bg-red-100 text-red-800 border border-red-200'
                            : margin.isBreakEven
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {margin.isLoss ? (
                          <>
                            <AlertTriangle className="w-3 h-3 text-red-600" />
                            <span>LOSS: {formatETB(margin.profit * item.quantity)}</span>
                          </>
                        ) : (
                          <>
                            <TrendingUp className="w-3 h-3 text-emerald-600" />
                            <span>
                              Profit: +{formatETB(margin.profit * item.quantity)} ({margin.marginPercent}%)
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Phase 2: Enhanced Partial / Full Customer Credit (Idda) Form */}
        {showCreditForm && (
          <div className="p-4 bg-amber-50/90 border-t border-b border-amber-200 space-y-3 animate-in slide-in-from-bottom-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-xs text-amber-950 flex items-center space-x-1.5">
                <User className="w-4 h-4 text-amber-700" />
                <span>Partial / Full Credit (Idda) Details:</span>
              </span>
              <button
                onClick={() => setShowCreditForm(false)}
                className="text-stone-500 hover:text-stone-800 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleCreditSubmit} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer Name *"
                  required
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-amber-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500 bg-white"
                  autoFocus
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone (e.g. 0911...)"
                  className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-amber-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500 bg-white"
                />
              </div>

              {/* Downpayment vs Remaining Debt Calculation */}
              <div className="p-3 bg-white rounded-2xl border border-amber-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-700">
                    Amount Paid Now (Downpayment):
                  </label>
                  <div className="flex items-center space-x-1">
                    <span className="text-xs font-black text-stone-900">ETB</span>
                    <input
                      type="number"
                      value={paidNowAmount}
                      onChange={(e) => setPaidNowAmount(e.target.value)}
                      max={cartTotalRevenue}
                      min={0}
                      className="w-20 text-right font-black text-sm px-2 py-0.5 rounded-lg border border-amber-400 bg-amber-50/50 focus:outline-hidden"
                    />
                  </div>
                </div>

                {/* Quick Downpayment Presets */}
                <div className="flex items-center space-x-1.5 pt-0.5">
                  <span className="text-[10px] text-stone-400 font-semibold">Quick:</span>
                  <button
                    type="button"
                    onClick={() => setDownpaymentPercent(0)}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                      paidNum === 0
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-stone-100 text-stone-700 border-stone-200'
                    }`}
                  >
                    0 (Full Debt)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDownpaymentPercent(25)}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 border border-stone-200"
                  >
                    25%
                  </button>
                  <button
                    type="button"
                    onClick={() => setDownpaymentPercent(50)}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 border border-stone-200"
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    onClick={() => setDownpaymentPercent(75)}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 border border-stone-200"
                  >
                    75%
                  </button>
                </div>

                {/* If Paid Now > 0, select how it's paid */}
                {paidNum > 0 && (
                  <div className="pt-2 border-t border-stone-100 space-y-1.5">
                    <span className="text-[11px] font-bold text-stone-600 block">
                      Downpayment Channel for {formatETB(paidNum)}:
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: PAYMENT_METHODS.TELEBIRR, label: 'Telebirr', icon: Smartphone },
                        { id: PAYMENT_METHODS.CASH, label: 'Cash', icon: Banknote },
                        { id: PAYMENT_METHODS.CBE_BIRR, label: 'CBE Birr', icon: Building2 }
                      ].map((m) => {
                        const Icon = m.icon;
                        const isSel = downpaymentMethod === m.id;
                        return (
                          <button
                            type="button"
                            key={m.id}
                            onClick={() => {
                              playTapSound();
                              setDownpaymentMethod(m.id);
                            }}
                            className={`py-1.5 px-1 rounded-xl text-xs font-bold flex items-center justify-center space-x-1 border ${
                              isSel
                                ? 'bg-boutique-600 text-white border-boutique-600 shadow-2xs'
                                : 'bg-stone-50 text-stone-700 border-stone-200'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Outstanding Balance Banner */}
                <div className="p-2 rounded-xl bg-amber-100/70 border border-amber-300 flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-900">Remaining Debt (Idda):</span>
                  <span className="font-black text-amber-950 text-sm">
                    {formatETB(remainingDebt)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-md shadow-amber-600/30 active-press transition flex items-center justify-center space-x-1.5 min-h-[48px]"
              >
                <span>Confirm {paidNum > 0 ? 'Split' : 'Full'} Credit Sale ({formatETB(grandTotalDue)})</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* Footer Checkout Section */}
        {cart.length > 0 && !showCreditForm && (
          <div className="p-4 bg-stone-100 border-t border-stone-200 space-y-2.5 safe-bottom">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                  Total Due
                </p>
                <div className="flex items-baseline space-x-2">
                  <span className="text-xl font-black text-stone-900">
                    {formatETB(grandTotalDue)}
                  </span>
                  {!isCashierMode && (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                      +{formatETB(cartTotalProfit)} profit
                    </span>
                  )}
                </div>
                {taxEnabled && (
                  <p className="text-[10px] font-semibold text-stone-500 mt-0.5">
                    Subtotal {formatETB(cartTotalRevenue)} + Tax (15%) {formatETB(vatTaxAmount)}
                  </p>
                )}
              </div>

              {/* Optional Cash Received & Auto Change Calculator */}
              <div className="text-right shrink-0">
                <label className="block text-[10px] font-bold text-stone-500 uppercase tracking-wider mb-0.5">
                  Cash Received (Br)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={cashReceivedInput}
                  onChange={(e) => setCashReceivedInput(e.target.value)}
                  placeholder={String(grandTotalDue)}
                  className="w-28 px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-right text-xs font-extrabold text-stone-900 focus:ring-2 focus:ring-emerald-400 focus:outline-none"
                />
                {liveChangeAmount > 0 && (
                  <p className="text-[10px] font-extrabold text-emerald-700 mt-0.5">
                    Change: {formatETB(liveChangeAmount)}
                  </p>
                )}
              </div>
            </div>

            {/* 4 One-Tap Mobile Payment Channels */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleCheckoutClick(PAYMENT_METHODS.CASH)}
                className="py-3 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md shadow-emerald-700/25 active-press transition flex flex-col items-center justify-center min-h-[48px]"
              >
                <span>💵 CASH</span>
                <span className="text-[10px] font-normal opacity-90">Physical Birr</span>
              </button>

              <button
                onClick={() => handleCheckoutClick(PAYMENT_METHODS.TELEBIRR)}
                className="py-3 px-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs shadow-md shadow-sky-700/25 active-press transition flex flex-col items-center justify-center min-h-[48px]"
              >
                <span>📱 TELEBIRR</span>
                <span className="text-[10px] font-normal opacity-90">Instant Transfer</span>
              </button>

              <button
                onClick={() => handleCheckoutClick(PAYMENT_METHODS.CBE_BIRR)}
                className="py-3 px-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs shadow-md shadow-purple-800/25 active-press transition flex flex-col items-center justify-center min-h-[48px]"
              >
                <span>🏦 CBE BIRR</span>
                <span className="text-[10px] font-normal opacity-90">CBE Mobile App</span>
              </button>

              <button
                onClick={() => handleCheckoutClick(PAYMENT_METHODS.CREDIT)}
                className="py-3 px-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-md shadow-amber-700/25 active-press transition flex flex-col items-center justify-center min-h-[48px]"
              >
                <span>📋 PARTIAL / CREDIT</span>
                <span className="text-[10px] font-normal opacity-90">Split or Idda Debt</span>
              </button>
            </div>
          </div>
        )}

        <OwnerPinOverrideModal
          isOpen={overrideModalOpen}
          onClose={() => {
            setOverrideModalOpen(false);
            setPendingPriceItemKey(null);
          }}
          onSuccess={() => {
            if (pendingPriceItemKey) {
              setEditingPriceKey(pendingPriceItemKey);
              setPendingPriceItemKey(null);
            }
          }}
          title="የዋጋ ቅናሽ ፈቃድ (Price Override Authorization)"
          subtitle="የሽያጭ ዋጋውን በእጅ ለመቀየር ወይም ቅናሽ ለማድረግ የባለቤቱን 4-አሃዝ ፒን ያስገቡ"
          actionLabel="Authorize Price Override"
        />

        <OwnerPinOverrideModal
          isOpen={creditOverrideModalOpen}
          onClose={() => {
            setCreditOverrideModalOpen(false);
            setPendingCreditData(null);
          }}
          onSuccess={() => {
            if (pendingCreditData) {
              executeCheckout(PAYMENT_METHODS.CREDIT, pendingCreditData);
              setPendingCreditData(null);
            }
          }}
          title="የብድር ቁጥጥር (Credit Authorization Required)"
          subtitle="ይህንን ዕቃ በብድር ለመስጠት የባለቤቱን 4-አሃዝ ፒን ያስገቡ (Enter Master Owner PIN to issue credit)"
          actionLabel="Authorize Credit Sale"
        />
      </div>
    </div>
  );
}
