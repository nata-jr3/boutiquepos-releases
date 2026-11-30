import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import OwnerPinOverrideModal from './OwnerPinOverrideModal';
import { logSecurityEvent, AUDIT_EVENT_TYPES } from '../utils/auditLogger';
import {
  X,
  RotateCcw,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  Package,
  Layers
} from 'lucide-react';
import { PAYMENT_METHODS, formatETB } from '../utils/constants';
import { playTapSound, playWarningSound } from '../utils/sound';

export default function ReturnExchangeModal() {
  const {
    returnExchangeModal,
    setReturnExchangeModal,
    products,
    processReturn,
    processExchange
  } = useStore();

  const { isCashierMode, isOwnerMode, currentTenant } = useTenant();
  const [mode, setMode] = useState('return'); // 'return' | 'exchange'
  const [selectedItemIndex, setSelectedItemIndex] = useState(0);
  const [returnQty, setReturnQty] = useState(1);
  const [targetExchangeSize, setTargetExchangeSize] = useState('');
  const [refundMethod, setRefundMethod] = useState(PAYMENT_METHODS.CASH);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  if (!returnExchangeModal) return null;

  const currentItem = returnExchangeModal.items[selectedItemIndex] || returnExchangeModal.items[0];
  const prod = products.find((p) => p.id === currentItem?.productId);
  const availableSizes = Object.entries(prod?.sizes || {});

  const soldQty = Number(currentItem?.quantity) || 1;
  const alreadyReturnedQty = (returnExchangeModal.returns || [])
    .filter(
      (r) =>
        (r.productId
          ? r.productId === currentItem?.productId
          : r.productName === currentItem?.productName) &&
        r.size === currentItem?.size
    )
    .reduce((acc, r) => acc + (Number(r.quantity) || 0), 0);
  const maxReturnableQty = Math.max(0, soldQty - alreadyReturnedQty);
  const effectiveReturnQty = Math.min(Math.max(1, returnQty), Math.max(1, maxReturnableQty));
  const unitRefund =
    currentItem?.lineNet !== undefined && soldQty > 0
      ? Number(currentItem.lineNet) / soldQty
      : Number(currentItem?.soldPrice || 0);
  const calculatedRefundTotal = Math.round(unitRefund * effectiveReturnQty * 100) / 100;

  const handleReturnSubmit = (e) => {
    e.preventDefault();
    if (!currentItem || maxReturnableQty <= 0) {
      playWarningSound();
      return;
    }

    if (isCashierMode) {
      setPendingAction(() => () => executeReturn());
      setPinModalOpen(true);
      return;
    }
    executeReturn();
  };

  const executeReturn = () => {
    const ok = processReturn(
      returnExchangeModal.id,
      {
        productId: currentItem.productId,
        productName: currentItem.productName,
        size: currentItem.size,
        quantity: effectiveReturnQty,
        soldPrice: currentItem.soldPrice,
        costPrice: currentItem.costPrice
      },
      refundMethod
    );
    if (ok) {
      logSecurityEvent({
        event_type: AUDIT_EVENT_TYPES.RETURN_OR_EXCHANGE,
        details: {
          type: 'RETURN',
          receiptNumber: returnExchangeModal.receiptNumber,
          productName: currentItem.productName,
          size: currentItem.size,
          quantity: effectiveReturnQty,
          refundAmount: calculatedRefundTotal,
          refundMethod
        },
        tenant_phone: currentTenant?.phone,
        shop_name: currentTenant?.shopName,
        cashier_name: isOwnerMode ? 'Master Owner' : (currentTenant?.cashierName || 'Staff'),
        device_fingerprint: currentTenant?.deviceFingerprint
      });
      setReturnExchangeModal(null);
    }
  };

  const handleExchangeSubmit = (e) => {
    e.preventDefault();
    if (!currentItem || !targetExchangeSize) {
      playWarningSound();
      return;
    }

    if (targetExchangeSize === currentItem.size) {
      playWarningSound();
      return;
    }

    if (isCashierMode) {
      setPendingAction(() => () => executeExchange());
      setPinModalOpen(true);
      return;
    }
    executeExchange();
  };

  const executeExchange = () => {
    const success = processExchange(returnExchangeModal.id, {
      productId: currentItem.productId,
      productName: currentItem.productName,
      oldSize: currentItem.size,
      newSize: targetExchangeSize,
      quantity: 1
    });

    if (success) {
      setReturnExchangeModal(null);
    }
  };

  const targetSizeStock = prod?.sizes?.[targetExchangeSize] || 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-boutique-100 text-boutique-700 flex items-center justify-center font-bold">
              {mode === 'return' ? <RotateCcw className="w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Return or Size Exchange
              </h2>
              <p className="text-xs text-stone-500">
                Receipt {returnExchangeModal.receiptNumber}
              </p>
            </div>
          </div>
          <button
            onClick={() => setReturnExchangeModal(null)}
            className="w-8 h-8 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center hover:bg-stone-300 active-press transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Selector Toggle */}
        <div className="p-3 bg-stone-100/80 border-b border-stone-200">
          <div className="grid grid-cols-2 gap-2 p-1 bg-white rounded-2xl shadow-2xs">
            <button
              onClick={() => {
                playTapSound();
                setMode('return');
              }}
              className={`py-2 px-3 rounded-xl text-xs font-black transition active-press flex items-center justify-center space-x-1.5 ${
                mode === 'return'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Full Return / Refund</span>
            </button>
            <button
              onClick={() => {
                playTapSound();
                setMode('exchange');
              }}
              className={`py-2 px-3 rounded-xl text-xs font-black transition active-press flex items-center justify-center space-x-1.5 ${
                mode === 'exchange'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Size Exchange (0 ETB)</span>
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Select which item from transaction */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">
              Select Item from Sale:
            </label>
            <div className="space-y-1.5">
              {returnExchangeModal.items.map((item, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => {
                    playTapSound();
                    setSelectedItemIndex(idx);
                    setReturnQty(1);
                    setTargetExchangeSize('');
                  }}
                  className={`w-full p-2.5 rounded-2xl border flex items-center justify-between text-left transition ${
                    selectedItemIndex === idx
                      ? 'bg-boutique-50 border-boutique-500 shadow-2xs ring-1 ring-boutique-500'
                      : 'bg-stone-50 border-stone-200'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <img
                      src={item.image}
                      alt={item.productName}
                      className="w-10 h-10 rounded-xl object-cover bg-white border border-stone-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-stone-900 truncate">
                        {item.productName}
                      </p>
                      <p className="text-[11px] text-stone-500">
                        Size: <strong className="text-stone-800">{item.size}</strong> • {formatETB(item.soldPrice)}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-black text-stone-900">
                    {formatETB(item.soldPrice * item.quantity)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Mode 1: Partial or Full Return Details */}
          {mode === 'return' && (
            <form onSubmit={handleReturnSubmit} className="space-y-3 pt-1">
              {maxReturnableQty <= 0 ? (
                <div className="p-3 bg-stone-100 rounded-2xl border border-stone-200 text-xs font-bold text-stone-700 text-center">
                  All {soldQty} unit(s) of {currentItem.productName} ({currentItem.size}) have already been returned.
                </div>
              ) : (
                <>
                  {/* Return Quantity Stepper */}
                  {soldQty > 1 && (
                    <div className="p-2.5 bg-stone-50 rounded-2xl border border-stone-200 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-stone-800 block">
                          Quantity to Return:
                        </span>
                        <span className="text-[10px] text-stone-500">
                          Sold {soldQty} · Remaining returnable: {maxReturnableQty}
                        </span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => setReturnQty((q) => Math.max(1, q - 1))}
                          className="w-7 h-7 rounded-lg bg-white border border-stone-300 font-black text-stone-800"
                        >
                          -
                        </button>
                        <span className="text-xs font-black w-5 text-center">
                          {effectiveReturnQty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setReturnQty((q) => Math.min(maxReturnableQty, q + 1))
                          }
                          className="w-7 h-7 rounded-lg bg-white border border-stone-300 font-black text-stone-800"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="p-3 bg-rose-50 rounded-2xl border border-rose-200 text-xs space-y-1.5 text-rose-950">
                    <span className="font-bold flex items-center space-x-1">
                      <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                      <span>Return Action Details:</span>
                    </span>
                    <p className="text-rose-800 leading-relaxed">
                      Size <strong>{currentItem.size}</strong> will be immediately restored into your boutique inventory (+{effectiveReturnQty} pc).
                    </p>
                    <div className="pt-1 flex items-center justify-between font-bold">
                      <span>Refund Amount to Customer:</span>
                      <span className="text-rose-700 text-sm font-black">
                        {formatETB(calculatedRefundTotal)}
                      </span>
                    </div>
                  </div>

                  {/* Refund Channel */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-700">
                      Refund Paid Via:
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: PAYMENT_METHODS.CASH, label: 'Cash Birr' },
                        { id: PAYMENT_METHODS.TELEBIRR, label: 'Telebirr' },
                        { id: PAYMENT_METHODS.CBE_BIRR, label: 'CBE Birr' }
                      ].map((m) => (
                        <button
                          type="button"
                          key={m.id}
                          onClick={() => setRefundMethod(m.id)}
                          className={`py-2 px-2 rounded-xl text-xs font-bold border transition ${
                            refundMethod === m.id
                              ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                              : 'bg-stone-50 text-stone-700 border-stone-200'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-md shadow-rose-600/30 active-press transition flex items-center justify-center space-x-2 min-h-[48px]"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>
                      Confirm Return &amp; Restock ({formatETB(calculatedRefundTotal)})
                    </span>
                  </button>
                </>
              )}
            </form>
          )}

          {/* Mode 2: Size Exchange Details */}
          {mode === 'exchange' && (
            <form onSubmit={handleExchangeSubmit} className="space-y-3 pt-1">
              <div className="p-3 bg-sky-50 rounded-2xl border border-sky-200 text-xs space-y-1.5 text-sky-950">
                <span className="font-bold flex items-center space-x-1">
                  <RefreshCw className="w-3.5 h-3.5 text-sky-600" />
                  <span>Size Exchange (Rebalances Variant Stock):</span>
                </span>
                <p className="text-sky-800 text-[11px] leading-relaxed">
                  Swaps customer's current <strong>Size {currentItem.size}</strong> for another available size of the same item. Total revenue remains unaffected (0 ETB).
                </p>
              </div>

              {/* Target Size Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-700">
                  Select New Target Size to Give Customer:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {availableSizes.map(([sz, stock]) => {
                    const isCurrent = sz === currentItem.size;
                    const count = Number(stock) || 0;
                    const isSelected = targetExchangeSize === sz;
                    const hasStock = count > 0;

                    return (
                      <button
                        type="button"
                        key={sz}
                        disabled={isCurrent || !hasStock}
                        onClick={() => {
                          playTapSound();
                          setTargetExchangeSize(sz);
                        }}
                        className={`min-h-[38px] px-2.5 py-1 rounded-xl text-xs font-bold border transition flex items-center space-x-1.5 ${
                          isCurrent
                            ? 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed opacity-60'
                            : !hasStock
                            ? 'bg-stone-50 text-stone-300 border-stone-200 line-through cursor-not-allowed'
                            : isSelected
                            ? 'bg-sky-600 text-white border-sky-600 shadow-2xs'
                            : 'bg-white text-stone-800 border-stone-300 hover:bg-stone-50'
                        }`}
                      >
                        <span>{sz}</span>
                        <span
                          className={`text-[10px] font-black px-1 rounded-full ${
                            isSelected ? 'bg-white/30 text-white' : 'bg-stone-200 text-stone-600'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status Note on chosen target size */}
              {targetExchangeSize && (
                <div className="p-2.5 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-between text-xs">
                  <span>
                    Exchange <strong>Size {currentItem.size}</strong> → <strong>Size {targetExchangeSize}</strong>
                  </span>
                  <span className="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                    {targetSizeStock} left in stock
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={!targetExchangeSize}
                className="w-full py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-extrabold text-xs shadow-md shadow-sky-600/30 active-press transition flex items-center justify-center space-x-2 min-h-[48px]"
              >
                <CheckCircle className="w-4 h-4" />
                <span>Confirm Size Exchange (0 ETB)</span>
              </button>
            </form>
          )}
        </div>
      </div>

      <OwnerPinOverrideModal
        isOpen={pinModalOpen}
        onClose={() => {
          setPinModalOpen(false);
          setPendingAction(null);
        }}
        onSuccess={() => {
          setPinModalOpen(false);
          if (pendingAction) {
            pendingAction();
            setPendingAction(null);
          }
        }}
        title="የዕቃ መመለስ / መቀየር ፈቃድ (Return / Exchange Authorization)"
        subtitle="ሽያጭ ለመመለስ ወይም ዕቃ ለመቀየር የባለቤቱን 4-አሃዝ ፒን ያስገቡ"
        actionLabel="Authorize Return/Exchange"
      />
    </div>
  );
}
