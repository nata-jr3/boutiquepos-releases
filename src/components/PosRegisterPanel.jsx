import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import OwnerPinOverrideModal from './OwnerPinOverrideModal';
import CustomerHistoryModal from './CustomerHistoryModal';
import {
  X,
  Trash2,
  Plus,
  Minus,
  Tag,
  AlertTriangle,
  TrendingUp,
  User,
  Users,
  Phone,
  ArrowRight,
  ShoppingBag,
  Percent,
  PauseCircle,
  PlayCircle,
  Layers,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import {
  PAYMENT_METHODS,
  formatETB,
  formatProfitMargin
} from '../utils/constants';
import { playTapSound, playWarningSound, playSuccessChime } from '../utils/sound';
import confetti from 'canvas-confetti';
import { logSecurityEvent, AUDIT_EVENT_TYPES } from '../utils/auditLogger';
import { computeLineFinalPrice, roundMoney } from '../utils/posEngine';

export default function PosRegisterPanel({ isDrawer = false, onCloseDrawer = null }) {
  const {
    cart,
    cartTotals,
    cartItemCount,
    cartTotalRevenue,
    cartTaxAmount,
    cartGrandTotal,
    cartTotalProfit,
    cartDiscount,
    setCartDiscount,
    updateCartItemDiscount,
    heldCarts,
    holdCurrentCart,
    resumeHeldCart,
    deleteHeldCart,
    selectedCustomer,
    setSelectedCustomerId,
    removeFromCart,
    updateCartQuantity,
    updateCartPriceOverride,
    clearCart,
    checkout,
    showToast
  } = useStore();

  const { isCashierMode, isOwnerMode, currentTenant } = useTenant();

  const [selectedPayment, setSelectedPayment] = useState(PAYMENT_METHODS.CASH);
  const [showCreditForm, setShowCreditForm] = useState(false);
  const [showSplitForm, setShowSplitForm] = useState(false);
  const [showHeldList, setShowHeldList] = useState(false);
  const [showDiscountPanel, setShowDiscountPanel] = useState(false);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);

  // Credit form state
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paidNowAmount, setPaidNowAmount] = useState('0');
  const [downpaymentMethod, setDownpaymentMethod] = useState(PAYMENT_METHODS.TELEBIRR);

  // Split payment state
  const [splitCash, setSplitCash] = useState('');
  const [splitTelebirr, setSplitTelebirr] = useState('');
  const [splitCbe, setSplitCbe] = useState('');

  // Cash received state
  const [cashReceivedInput, setCashReceivedInput] = useState('');

  // Line editing & discounts
  const [editingPriceKey, setEditingPriceKey] = useState(null);
  const [editingDiscountKey, setEditingDiscountKey] = useState(null);

  // Owner PIN override states
  const [overrideModalOpen, setOverrideModalOpen] = useState(false);
  const [pendingPriceItemKey, setPendingPriceItemKey] = useState(null);
  const [pendingOverrideAction, setPendingOverrideAction] = useState(null);
  const [creditOverrideModalOpen, setCreditOverrideModalOpen] = useState(false);
  const [pendingCreditData, setPendingCreditData] = useState(null);

  // Pre-fill customer name/phone on credit form when a customer is attached
  useEffect(() => {
    if (selectedCustomer) {
      setCustomerName(selectedCustomer.name || '');
      setCustomerPhone(selectedCustomer.phone !== 'N/A' ? selectedCustomer.phone || '' : '');
    }
  }, [selectedCustomer]);

  const taxEnabled = Boolean(currentTenant?.enableVatTax);
  const grandTotalDue = cartGrandTotal;
  const parsedCashReceived = Number(cashReceivedInput);
  const liveChangeAmount =
    Number.isFinite(parsedCashReceived) && parsedCashReceived > grandTotalDue
      ? roundMoney(parsedCashReceived - grandTotalDue)
      : 0;

  // Split math
  const splitCashNum = Math.max(0, Number(splitCash) || 0);
  const splitTeleNum = Math.max(0, Number(splitTelebirr) || 0);
  const splitCbeNum = Math.max(0, Number(splitCbe) || 0);
  const splitTotalTendered = roundMoney(splitCashNum + splitTeleNum + splitCbeNum);
  const splitRemaining = roundMoney(Math.max(0, grandTotalDue - splitTotalTendered));
  const splitChange = roundMoney(Math.max(0, splitTotalTendered - grandTotalDue));

  const enterCheckoutRef = useRef(null);

  useEffect(() => {
    const onEnterCheckout = () => {
      if (
        cart.length > 0 &&
        !showCreditForm &&
        !showSplitForm &&
        !editingPriceKey &&
        !editingDiscountKey &&
        !overrideModalOpen &&
        !creditOverrideModalOpen &&
        !customerModalOpen
      ) {
        enterCheckoutRef.current?.();
      }
    };
    const onEsc = () => {
      setOverrideModalOpen(false);
      setCreditOverrideModalOpen(false);
      setShowCreditForm(false);
      setShowSplitForm(false);
      setEditingPriceKey(null);
      setEditingDiscountKey(null);
      setCustomerModalOpen(false);
    };
    window.addEventListener('boutiquepos-checkout-enter', onEnterCheckout);
    window.addEventListener('boutiquepos-esc', onEsc);
    return () => {
      window.removeEventListener('boutiquepos-checkout-enter', onEnterCheckout);
      window.removeEventListener('boutiquepos-esc', onEsc);
    };
  }, [
    cart.length,
    showCreditForm,
    showSplitForm,
    editingPriceKey,
    editingDiscountKey,
    overrideModalOpen,
    creditOverrideModalOpen,
    customerModalOpen
  ]);

  const logAudit = (eventType, details, itemsSnapshot = cart) => {
    logSecurityEvent({
      event_type: eventType,
      details,
      items: itemsSnapshot,
      tenant_phone: currentTenant?.phone,
      shop_name: currentTenant?.shopName || 'BoutiquePOS',
      cashier_name: isOwnerMode
        ? 'Master Owner'
        : currentTenant?.cashierName
        ? `Cashier: ${currentTenant.cashierName}`
        : 'Cashier: Staff',
      device_fingerprint: currentTenant?.deviceFingerprint
    });
  };

  const initiatePriceEdit = (itemId) => {
    if (isCashierMode) {
      setPendingPriceItemKey(itemId);
      setPendingOverrideAction(() => () => setEditingPriceKey(itemId));
      setOverrideModalOpen(true);
      logAudit(
        AUDIT_EVENT_TYPES.PRICE_OVERRIDE_ATTEMPT,
        { itemId, action: 'Cashier initiated price override' },
        cart.filter((it) => it.id === itemId)
      );
      return;
    }
    setEditingPriceKey(itemId);
  };

  const initiateLineDiscountEdit = (itemId) => {
    if (isCashierMode) {
      setPendingPriceItemKey(itemId);
      setPendingOverrideAction(() => () => setEditingDiscountKey(itemId));
      setOverrideModalOpen(true);
      logAudit(
        AUDIT_EVENT_TYPES.DISCOUNT_APPLIED,
        { itemId, action: 'Cashier requested line discount' },
        cart.filter((it) => it.id === itemId)
      );
      return;
    }
    setEditingDiscountKey((prev) => (prev === itemId ? null : itemId));
  };

  const initiateCartDiscountToggle = () => {
    if (isCashierMode && !showDiscountPanel) {
      setPendingPriceItemKey(null);
      setPendingOverrideAction(() => () => setShowDiscountPanel(true));
      setOverrideModalOpen(true);
      logAudit(AUDIT_EVENT_TYPES.DISCOUNT_APPLIED, {
        action: 'Cashier requested cart-level discount'
      });
      return;
    }
    setShowDiscountPanel((prev) => !prev);
  };

  const executeCheckout = (paymentMethod, customer = {}) => {
    const idempotencyKey = `pos_${Date.now()}_${cartItemCount}_${grandTotalDue}`;
    const success = checkout(paymentMethod, {
      ...customer,
      idempotencyKey
    });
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
      setShowSplitForm(false);
      setCustomerName('');
      setCustomerPhone('');
      setPaidNowAmount('0');
      setCashReceivedInput('');
      setSplitCash('');
      setSplitTelebirr('');
      setSplitCbe('');
    }
  };

  const handleCheckoutClick = (paymentMethod) => {
    setSelectedPayment(paymentMethod);
    playTapSound();
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(30);
      } catch {}
    }

    if (paymentMethod === PAYMENT_METHODS.CREDIT) {
      setShowSplitForm(false);
      setShowCreditForm(true);
      setPaidNowAmount('0');
      return;
    }

    if (paymentMethod === PAYMENT_METHODS.SPLIT) {
      setShowCreditForm(false);
      setShowSplitForm(true);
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
    const method =
      selectedPayment === PAYMENT_METHODS.CREDIT || selectedPayment === PAYMENT_METHODS.SPLIT
        ? PAYMENT_METHODS.CASH
        : selectedPayment;
    handleCheckoutClick(method);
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

    const canCashierRecordDebt = Boolean(currentTenant?.cashierPermissions?.canRecordDebt);
    if (isCashierMode && !canCashierRecordDebt) {
      setPendingCreditData(creditPayload);
      setCreditOverrideModalOpen(true);
      logAudit(AUDIT_EVENT_TYPES.CREDIT_ISSUE_ATTEMPT, {
        customerName: creditPayload.name,
        remainingDebt: grandTotalDue - paidNum,
        action: 'Debt sale requires Master Owner PIN authorization'
      });
      return;
    }

    executeCheckout(PAYMENT_METHODS.CREDIT, creditPayload);
  };

  const handleSplitSubmit = (e) => {
    e.preventDefault();
    if (splitTotalTendered <= 0) {
      playWarningSound();
      showToast('Enter at least one payment channel amount.', 'warning');
      return;
    }

    const splitTenders = [
      { method: PAYMENT_METHODS.CASH, amount: splitCashNum },
      { method: PAYMENT_METHODS.TELEBIRR, amount: splitTeleNum },
      { method: PAYMENT_METHODS.CBE_BIRR, amount: splitCbeNum }
    ].filter((t) => t.amount > 0);

    if (splitRemaining > 0) {
      // Partial split leaving remaining debt requires customer name
      const effectiveName = (selectedCustomer?.name || customerName).trim();
      if (!effectiveName) {
        playWarningSound();
        showToast(
          `Remaining ${formatETB(splitRemaining)} unpaid. Enter customer name or pay full amount.`,
          'warning'
        );
        return;
      }
      const canCashierRecordDebt = Boolean(currentTenant?.cashierPermissions?.canRecordDebt);
      const splitCreditPayload = {
        name: effectiveName,
        phone: (selectedCustomer?.phone || customerPhone || 'N/A').trim(),
        splitTenders
      };
      if (isCashierMode && !canCashierRecordDebt) {
        setPendingCreditData({ ...splitCreditPayload, isSplitDebt: true });
        setCreditOverrideModalOpen(true);
        return;
      }
      executeCheckout(PAYMENT_METHODS.SPLIT, splitCreditPayload);
      return;
    }

    executeCheckout(PAYMENT_METHODS.SPLIT, { splitTenders });
  };

  const handleClearCart = () => {
    if (cart.length > 0) {
      logAudit(AUDIT_EVENT_TYPES.CART_VOIDED, {
        totalAmount: grandTotalDue,
        itemCount: cartItemCount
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
    <div
      className={`bg-white flex flex-col overflow-hidden ${
        isDrawer
          ? 'w-full max-w-md rounded-t-3xl shadow-float max-h-[92vh]'
          : 'rounded-3xl border border-stone-200/90 shadow-soft h-full max-h-[calc(100vh-88px)]'
      }`}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-stone-200 bg-boutique-50/70 shrink-0 space-y-2">
        {isDrawer && <div className="w-12 h-1.5 bg-stone-300 rounded-full mx-auto mb-1" />}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2 min-w-0">
            <ShoppingBag className="w-5 h-5 text-boutique-600 shrink-0" />
            <h2 className="text-sm font-extrabold text-stone-900 truncate">
              {isDrawer ? `Checkout (${cartItemCount})` : `Active Register (${cartItemCount})`}
            </h2>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            {/* Hold Order */}
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => holdCurrentCart()}
                className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold flex items-center space-x-1 transition"
                title="Hold / Park current order"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                <span>Hold</span>
              </button>
            )}

            {/* Held Orders Queue Toggle */}
            {heldCarts.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowHeldList((prev) => !prev);
                }}
                className={`px-2 py-1 rounded-lg text-[11px] font-extrabold flex items-center space-x-1 border transition ${
                  showHeldList
                    ? 'bg-boutique-600 text-white border-boutique-600'
                    : 'bg-white text-boutique-800 border-boutique-300 hover:bg-boutique-50'
                }`}
                title="Resume a parked order"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                <span>Held ({heldCarts.length})</span>
              </button>
            )}

            {cart.length > 0 && (
              <button
                type="button"
                onClick={handleClearCart}
                className="text-[11px] text-red-600 font-bold hover:underline px-1.5 py-1"
              >
                Clear
              </button>
            )}

            {isDrawer && onCloseDrawer && (
              <button
                type="button"
                onClick={onCloseDrawer}
                className="w-7 h-7 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center hover:bg-stone-300 transition"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Customer Selector Bar */}
        <div className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-stone-200">
          {selectedCustomer ? (
            <>
              <div className="flex items-center space-x-1.5 min-w-0">
                <User className="w-3.5 h-3.5 text-boutique-600 shrink-0" />
                <span className="text-[11px] font-extrabold text-stone-900 truncate">
                  {selectedCustomer.name}
                </span>
                <span className="text-[10px] text-stone-500 shrink-0">
                  {selectedCustomer.phone !== 'N/A' ? selectedCustomer.phone : ''}
                </span>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setCustomerModalOpen(true)}
                  className="text-[10px] font-bold text-boutique-700 hover:underline"
                >
                  History
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(null)}
                  className="text-[10px] font-bold text-stone-400 hover:text-red-600"
                  title="Detach customer"
                >
                  ✕
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setCustomerModalOpen(true);
              }}
              className="w-full flex items-center justify-between text-[11px] font-bold text-stone-600 hover:text-boutique-700 transition"
            >
              <span className="flex items-center space-x-1.5">
                <Users className="w-3.5 h-3.5 text-boutique-600" />
                <span>Walk-in Customer · Tap to select / view history</span>
              </span>
              <span className="text-[10px] text-boutique-600 font-extrabold">+ CRM</span>
            </button>
          )}
        </div>
      </div>

      {/* Held / Parked Carts Drawer */}
      {showHeldList && heldCarts.length > 0 && (
        <div className="p-3 bg-amber-50 border-b border-amber-200 space-y-2 max-h-48 overflow-y-auto shrink-0">
          <p className="text-[10px] font-black text-amber-900 uppercase tracking-wider">
            Parked / Held Orders ({heldCarts.length})
          </p>
          {heldCarts.map((held) => (
            <div
              key={held.id}
              className="p-2 rounded-xl bg-white border border-amber-200 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-stone-900 truncate">
                  {held.label}
                </p>
                <p className="text-[10px] text-stone-500">
                  {held.itemCount} items · {formatETB(held.totalEstimate)} ·{' '}
                  {new Date(held.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              </div>
              <div className="flex items-center space-x-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    resumeHeldCart(held.id);
                    setShowHeldList(false);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={() => deleteHeldCart(held.id)}
                  className="p-1 text-stone-400 hover:text-red-600"
                  title="Discard held order"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Cart Items Scrollable List */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 hide-scrollbar min-h-[140px]">
        {cart.length === 0 ? (
          <div className="py-10 text-center space-y-2 text-stone-400">
            <ShoppingBag className="w-10 h-10 mx-auto text-stone-300" />
            <p className="font-bold text-stone-700 text-xs">Register is Ready</p>
            <p className="text-[11px] text-stone-500 max-w-[230px] mx-auto leading-relaxed">
              Tap any size badge on the catalog {isDrawer ? 'behind this drawer' : 'on the left'} to add items instantly.
            </p>
          </div>
        ) : (
          cart.map((item) => {
            const margin = formatProfitMargin(item.unitPrice, item.costPrice);
            const isOverridden = item.unitPrice !== item.originalSellPrice;
            const isEditingPrice = editingPriceKey === item.id;
            const isEditingDiscount = editingDiscountKey === item.id;
            const lineCalc = computeLineFinalPrice(item);

            return (
              <div
                key={item.id}
                className="p-2.5 rounded-2xl border border-stone-200 bg-white shadow-2xs space-y-2"
              >
                <div className="flex items-start space-x-2.5">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-stone-100"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1">
                      <h3 className="font-bold text-stone-900 text-xs leading-tight truncate">
                        {item.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        className="text-stone-400 hover:text-red-600 p-0.5 transition shrink-0"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center space-x-1.5 mt-1 flex-wrap gap-y-1">
                      <span className="bg-boutique-100 text-boutique-900 text-[10px] font-black px-1.5 py-0.5 rounded">
                        Size: {item.size}
                      </span>
                      {!isCashierMode && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            margin.isLoss
                              ? 'bg-red-100 text-red-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          +{formatETB(margin.profit * item.quantity)}
                        </span>
                      )}
                      {lineCalc.discountAmount > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                          -{formatETB(lineCalc.discountAmount)} off
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quantity & Price / Discount Row */}
                <div className="flex items-center justify-between pt-1.5 border-t border-stone-100 gap-2">
                  {/* Qty Stepper */}
                  <div className="flex items-center space-x-1 bg-stone-100 rounded-xl p-0.5 border border-stone-200">
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                      className="w-7 h-7 rounded-lg bg-white text-stone-700 flex items-center justify-center shadow-2xs active-press transition"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-black text-stone-900 w-5 text-center">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                      disabled={item.quantity >= item.maxStock}
                      className="w-7 h-7 rounded-lg bg-white text-stone-700 flex items-center justify-center shadow-2xs active-press transition disabled:opacity-40"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Price & Line Discount */}
                  <div className="flex items-center space-x-1.5">
                    {isEditingPrice ? (
                      <div className="flex items-center space-x-1">
                        <input
                          type="number"
                          defaultValue={item.unitPrice}
                          autoFocus
                          onBlur={(e) => {
                            updateCartPriceOverride(item.id, e.target.value);
                            setEditingPriceKey(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              updateCartPriceOverride(item.id, e.target.value);
                              setEditingPriceKey(null);
                            }
                          }}
                          className="w-20 px-2 py-1 border-2 border-boutique-500 rounded-lg text-xs font-bold text-stone-900 bg-white focus:outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingPriceKey(null)}
                          className="text-xs text-boutique-600 font-bold"
                        >
                          OK
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => initiatePriceEdit(item.id)}
                          className="text-right group flex items-center space-x-1 px-2 py-1 rounded-lg hover:bg-stone-50 border border-transparent hover:border-stone-200 transition"
                          title="Tap to adjust unit price"
                        >
                          <div className="text-right">
                            <span
                              className={`text-xs font-black block leading-tight ${
                                isOverridden ? 'text-amber-700' : 'text-stone-900'
                              }`}
                            >
                              {formatETB(lineCalc.lineNet)}
                            </span>
                            {isOverridden && (
                              <span className="text-[9px] text-stone-400 line-through">
                                {formatETB(item.originalSellPrice * item.quantity)}
                              </span>
                            )}
                          </div>
                          <Tag className="w-3 h-3 text-stone-400 group-hover:text-boutique-600" />
                        </button>

                        <button
                          type="button"
                          onClick={() => initiateLineDiscountEdit(item.id)}
                          className={`p-1.5 rounded-lg border text-[10px] font-bold transition ${
                            item.discountValue > 0 || isEditingDiscount
                              ? 'bg-amber-100 border-amber-300 text-amber-900'
                              : 'bg-stone-50 border-stone-200 text-stone-500 hover:text-boutique-700'
                          }`}
                          title="Apply line discount"
                        >
                          <Percent className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Inline Line Discount Editor */}
                {isEditingDiscount && (
                  <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-amber-900 shrink-0">
                      Item Discount:
                    </span>
                    <div className="flex items-center space-x-1">
                      <select
                        value={item.discountType || 'fixed'}
                        onChange={(e) =>
                          updateCartItemDiscount(item.id, e.target.value, item.discountValue || 0)
                        }
                        className="px-1.5 py-1 rounded-lg border border-amber-300 bg-white text-[10px] font-bold text-stone-800"
                      >
                        <option value="fixed">ETB</option>
                        <option value="percent">%</option>
                      </select>
                      <input
                        type="number"
                        min={0}
                        value={item.discountValue || ''}
                        onChange={(e) =>
                          updateCartItemDiscount(item.id, item.discountType || 'fixed', e.target.value)
                        }
                        placeholder="0"
                        className="w-16 px-2 py-1 rounded-lg border border-amber-300 bg-white text-xs font-bold text-stone-900"
                      />
                      <button
                        type="button"
                        onClick={() => setEditingDiscountKey(null)}
                        className="px-2 py-1 rounded-lg bg-stone-900 text-white text-[10px] font-bold"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Credit Sale Form */}
      {cart.length > 0 && showCreditForm && (
        <div className="p-3.5 bg-amber-50 border-t border-amber-200 space-y-2.5 overflow-y-auto max-h-[55vh] shrink-0">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-amber-950 text-xs flex items-center space-x-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Credit Sale / Downpayment (Idda)</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowCreditForm(false)}
              className="text-xs font-bold text-stone-500 hover:text-stone-800 underline"
            >
              Back
            </button>
          </div>

          <form onSubmit={handleCreditSubmit} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="relative">
                <User className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-stone-400" />
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer Name *"
                  className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-stone-400" />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone (09...)"
                  className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="p-2.5 bg-white rounded-xl border border-amber-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-stone-700">Paid Now (Downpayment):</span>
                <div className="flex items-center space-x-1">
                  {[0, 30, 50].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setDownpaymentPercent(pct)}
                      className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-700 text-[10px] font-bold hover:bg-stone-200"
                    >
                      {pct === 0 ? 'None' : `${pct}%`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="number"
                  min={0}
                  max={grandTotalDue}
                  value={paidNowAmount}
                  onChange={(e) => setPaidNowAmount(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-black text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
                <span className="text-xs font-bold text-stone-500">ETB</span>
              </div>

              {paidNum > 0 && (
                <div className="grid grid-cols-3 gap-1 pt-0.5">
                  {[
                    { id: PAYMENT_METHODS.CASH, label: 'Cash' },
                    { id: PAYMENT_METHODS.TELEBIRR, label: 'Telebirr' },
                    { id: PAYMENT_METHODS.CBE_BIRR, label: 'CBE' }
                  ].map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setDownpaymentMethod(ch.id)}
                      className={`py-1 rounded-lg text-[10px] font-bold border transition ${
                        downpaymentMethod === ch.id
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-stone-50 text-stone-600 border-stone-200'
                      }`}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="p-2 rounded-lg bg-amber-100/70 border border-amber-300 flex items-center justify-between text-xs">
                <span className="font-bold text-amber-900">Remaining Debt (Idda):</span>
                <span className="font-black text-amber-950">{formatETB(remainingDebt)}</span>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-sm active-press transition flex items-center justify-center space-x-1.5"
            >
              <span>Confirm {paidNum > 0 ? 'Split' : 'Full'} Credit Sale ({formatETB(grandTotalDue)})</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Multi-Tender Split Payment Form */}
      {cart.length > 0 && showSplitForm && (
        <div className="p-3.5 bg-boutique-50 border-t border-boutique-200 space-y-2.5 overflow-y-auto max-h-[55vh] shrink-0">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-boutique-900 text-xs flex items-center space-x-1.5">
              <Layers className="w-4 h-4 text-boutique-600" />
              <span>Split Payment ({formatETB(grandTotalDue)})</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowSplitForm(false)}
              className="text-xs font-bold text-stone-500 hover:text-stone-800 underline"
            >
              Back
            </button>
          </div>

          <form onSubmit={handleSplitSubmit} className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] font-bold text-emerald-800 block mb-0.5">
                  💵 Cash
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={splitCash}
                  onChange={(e) => setSplitCash(e.target.value)}
                  placeholder="0"
                  className="w-full px-2 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-bold text-stone-900"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-sky-800 block mb-0.5">
                  📱 Telebirr
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={splitTelebirr}
                  onChange={(e) => setSplitTelebirr(e.target.value)}
                  placeholder="0"
                  className="w-full px-2 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-bold text-stone-900"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-purple-800 block mb-0.5">
                  🏦 CBE Birr
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={splitCbe}
                  onChange={(e) => setSplitCbe(e.target.value)}
                  placeholder="0"
                  className="w-full px-2 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-bold text-stone-900"
                />
              </div>
            </div>

            {splitRemaining > 0 && !selectedCustomer && (
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer Name (for unpaid debt)"
                  className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-[11px] font-semibold"
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone (09...)"
                  className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-[11px] font-semibold"
                />
              </div>
            )}

            <div className="p-2 rounded-xl bg-white border border-boutique-200 flex items-center justify-between text-[11px]">
              <span className="font-bold text-stone-600">
                Tendered: <strong className="text-stone-900">{formatETB(splitTotalTendered)}</strong>
              </span>
              {splitRemaining > 0 ? (
                <span className="font-black text-amber-700">
                  Remaining Debt: {formatETB(splitRemaining)}
                </span>
              ) : (
                <span className="font-black text-emerald-700">
                  {splitChange > 0 ? `Change: ${formatETB(splitChange)}` : 'Exact Full Payment ✓'}
                </span>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-boutique-700 hover:bg-boutique-800 text-white font-extrabold text-xs shadow-sm active-press transition flex items-center justify-center space-x-1.5"
            >
              <span>Complete Split Checkout ({formatETB(grandTotalDue)})</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Footer Checkout Section */}
      {cart.length > 0 && !showCreditForm && !showSplitForm && (
        <div className="p-3.5 bg-stone-100 border-t border-stone-200 space-y-2.5 shrink-0">
          {/* Cart-Level Discount Toggle */}
          <div>
            <button
              type="button"
              onClick={initiateCartDiscountToggle}
              className="text-[11px] font-extrabold text-boutique-700 hover:text-boutique-900 flex items-center space-x-1"
            >
              <Percent className="w-3 h-3" />
              <span>
                {cartTotals.cartDiscountAmount > 0
                  ? `Cart Discount: -${formatETB(cartTotals.cartDiscountAmount)}`
                  : 'Add Cart Discount'}
              </span>
              {showDiscountPanel ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>

            {showDiscountPanel && (
              <div className="mt-1.5 p-2 rounded-xl bg-white border border-stone-200 flex items-center justify-between gap-2">
                <div className="flex items-center space-x-1.5">
                  <select
                    value={cartDiscount.type}
                    onChange={(e) =>
                      setCartDiscount((prev) => ({ ...prev, type: e.target.value }))
                    }
                    className="px-2 py-1 rounded-lg border border-stone-300 bg-stone-50 text-xs font-bold"
                  >
                    <option value="fixed">ETB Off</option>
                    <option value="percent">% Off</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={cartDiscount.value || ''}
                    onChange={(e) =>
                      setCartDiscount((prev) => ({
                        ...prev,
                        value: Math.max(0, Number(e.target.value) || 0)
                      }))
                    }
                    placeholder="0"
                    className="w-20 px-2 py-1 rounded-lg border border-stone-300 bg-white text-xs font-bold"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCartDiscount({ type: 'fixed', value: 0, reason: '' });
                    setShowDiscountPanel(false);
                  }}
                  className="text-[10px] font-bold text-stone-500 hover:text-red-600"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          {/* Totals + Optional Cash Received */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
                Total Due
              </p>
              <div className="flex items-baseline space-x-1.5 flex-wrap">
                <span className="text-xl font-black text-stone-900">
                  {formatETB(grandTotalDue)}
                </span>
                {!isCashierMode && (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                    +{formatETB(cartTotalProfit)} profit
                  </span>
                )}
              </div>
              {(cartTotals.totalDiscounts > 0 || taxEnabled) && (
                <p className="text-[10px] font-semibold text-stone-500 mt-0.5 leading-tight">
                  {cartTotals.totalDiscounts > 0 && `Disc -${formatETB(cartTotals.totalDiscounts)} `}
                  {taxEnabled && `· Sub ${formatETB(cartTotalRevenue)} + VAT ${formatETB(cartTaxAmount)}`}
                </p>
              )}
            </div>

            <div className="text-right shrink-0">
              <label className="block text-[10px] font-bold text-stone-500 uppercase tracking-wider mb-0.5">
                Cash Received
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={cashReceivedInput}
                onChange={(e) => setCashReceivedInput(e.target.value)}
                placeholder={String(grandTotalDue)}
                className="w-24 px-2 py-1 rounded-lg border border-stone-300 bg-white text-right text-xs font-extrabold text-stone-900 focus:ring-2 focus:ring-emerald-400 focus:outline-none"
              />
              {liveChangeAmount > 0 && (
                <p className="text-[10px] font-extrabold text-emerald-700 mt-0.5">
                  Change: {formatETB(liveChangeAmount)}
                </p>
              )}
            </div>
          </div>

          {/* 4 Payment Channels + Split Button */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => handleCheckoutClick(PAYMENT_METHODS.CASH)}
              className="py-2.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm active-press transition flex flex-col items-center justify-center min-h-[44px]"
            >
              <span>💵 CASH</span>
              <span className="text-[9px] font-normal opacity-90">Physical Birr</span>
            </button>

            <button
              type="button"
              onClick={() => handleCheckoutClick(PAYMENT_METHODS.TELEBIRR)}
              className="py-2.5 px-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs shadow-sm active-press transition flex flex-col items-center justify-center min-h-[44px]"
            >
              <span>📱 TELEBIRR</span>
              <span className="text-[9px] font-normal opacity-90">Instant Transfer</span>
            </button>

            <button
              type="button"
              onClick={() => handleCheckoutClick(PAYMENT_METHODS.CBE_BIRR)}
              className="py-2.5 px-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs shadow-sm active-press transition flex flex-col items-center justify-center min-h-[44px]"
            >
              <span>🏦 CBE BIRR</span>
              <span className="text-[9px] font-normal opacity-90">Bank App</span>
            </button>

            <button
              type="button"
              onClick={() => handleCheckoutClick(PAYMENT_METHODS.CREDIT)}
              className="py-2.5 px-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-sm active-press transition flex flex-col items-center justify-center min-h-[44px]"
            >
              <span>🧾 CREDIT (IDDA)</span>
              <span className="text-[9px] font-normal opacity-90">Debt / Partial</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleCheckoutClick(PAYMENT_METHODS.SPLIT)}
            className="w-full py-2 px-3 rounded-xl bg-white hover:bg-boutique-50 text-boutique-900 border border-boutique-300 font-extrabold text-[11px] flex items-center justify-center space-x-1.5 active-press transition"
          >
            <Layers className="w-3.5 h-3.5 text-boutique-600" />
            <span>Split Payment (Mix Cash + Telebirr + CBE)</span>
          </button>
        </div>
      )}

      {/* Owner PIN Override Modal (Price / Discount) */}
      <OwnerPinOverrideModal
        isOpen={overrideModalOpen}
        onClose={() => {
          setOverrideModalOpen(false);
          setPendingPriceItemKey(null);
          setPendingOverrideAction(null);
        }}
        actionLabel="Authorize Price / Discount Adjustment"
        onSuccess={() => {
          setOverrideModalOpen(false);
          if (pendingOverrideAction) {
            pendingOverrideAction();
          } else if (pendingPriceItemKey) {
            setEditingPriceKey(pendingPriceItemKey);
          }
          setPendingPriceItemKey(null);
          setPendingOverrideAction(null);
        }}
      />

      {/* Owner PIN Override Modal (Credit / Split Debt) */}
      <OwnerPinOverrideModal
        isOpen={creditOverrideModalOpen}
        onClose={() => {
          setCreditOverrideModalOpen(false);
          setPendingCreditData(null);
        }}
        actionLabel="Authorize Credit Sale (Idda)"
        onSuccess={() => {
          setCreditOverrideModalOpen(false);
          if (pendingCreditData) {
            const method = pendingCreditData.isSplitDebt
              ? PAYMENT_METHODS.SPLIT
              : PAYMENT_METHODS.CREDIT;
            executeCheckout(method, pendingCreditData);
            setPendingCreditData(null);
          }
        }}
      />

      {/* Customer Directory & Purchase History Modal */}
      <CustomerHistoryModal
        isOpen={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
      />
    </div>
  );
}
