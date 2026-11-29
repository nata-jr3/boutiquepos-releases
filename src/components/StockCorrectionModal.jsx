import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import OwnerPinOverrideModal from './OwnerPinOverrideModal';
import { logSecurityEvent, AUDIT_EVENT_TYPES } from '../utils/auditLogger';
import {
  X,
  SlidersHorizontal,
  Plus,
  Minus,
  AlertTriangle,
  CheckCircle,
  FileText,
  Clock,
  Lock
} from 'lucide-react';
import { ADJUSTMENT_REASONS, formatETB } from '../utils/constants';
import { playTapSound, playWarningSound } from '../utils/sound';

export default function StockCorrectionModal() {
  const {
    stockCorrectionModal,
    setStockCorrectionModal,
    recordStockCorrection,
    inventoryAdjustments
  } = useStore();

  const { isCashierMode, currentTenant } = useTenant();

  const prod = stockCorrectionModal;
  const sizeEntries = Object.entries(prod?.sizes || {});

  const [selectedSize, setSelectedSize] = useState(sizeEntries[0]?.[0] || '');
  const [delta, setDelta] = useState(-1);
  const [reason, setReason] = useState(ADJUSTMENT_REASONS[0].id);
  const [note, setNote] = useState('');
  const [pinModalOpen, setPinModalOpen] = useState(false);

  if (!stockCorrectionModal) return null;

  const currentStock = prod.sizes?.[selectedSize] || 0;
  const projectedStock = Math.max(0, currentStock + delta);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedSize || delta === 0) {
      playWarningSound();
      return;
    }

    if (isCashierMode) {
      setPinModalOpen(true);
      logSecurityEvent({
        event_type: AUDIT_EVENT_TYPES.STOCK_ADJUST_ATTEMPT,
        details: { productName: prod.name, size: selectedSize, delta, reason },
        tenant_phone: currentTenant?.phone,
        shop_name: currentTenant?.shopName || 'Bole Kids Corner',
        cashier_name: currentTenant?.cashierName ? `Cashier: ${currentTenant.cashierName}` : 'Cashier: Staff',
        device_fingerprint: currentTenant?.deviceFingerprint
      });
      return;
    }

    applyCorrection();
  };

  const applyCorrection = () => {
    recordStockCorrection(prod.id, selectedSize, delta, reason, note);
    setStockCorrectionModal(null);
  };

  // Recent adjustments for this product
  const recentAdjustments = inventoryAdjustments.filter(
    (a) => a.productId === prod.id
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-boutique-100 text-boutique-700 flex items-center justify-center font-bold">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Stock Correction & Damage Audit
              </h2>
              <p className="text-xs text-stone-500 truncate max-w-[220px]">
                {prod.name}
              </p>
            </div>
          </div>
          <button
            onClick={() => setStockCorrectionModal(null)}
            className="w-8 h-8 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center hover:bg-stone-300 active-press transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Product Thumbnail & Meta */}
          <div className="flex items-center space-x-3 p-3 bg-stone-50 rounded-2xl border border-stone-200">
            <img
              src={prod.image}
              alt={prod.name}
              className="w-12 h-12 rounded-xl object-cover bg-white border border-stone-200 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <h3 className="font-extrabold text-xs text-stone-900 truncate">
                {prod.name}
              </h3>
              <p className="text-[11px] text-stone-500">
                Cost: {formatETB(prod.costPrice)} • Retail: {formatETB(prod.sellPrice)}
              </p>
            </div>
          </div>

          {/* Select Size Variant to Correct */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">
              1. Choose Size Variant:
            </label>
            <div className="flex flex-wrap gap-1.5">
              {sizeEntries.map(([sz, stock]) => {
                const count = Number(stock) || 0;
                const isSelected = (selectedSize || sizeEntries[0][0]) === sz;

                return (
                  <button
                    type="button"
                    key={sz}
                    onClick={() => {
                      playTapSound();
                      setSelectedSize(sz);
                    }}
                    className={`min-h-[38px] px-2.5 py-1 rounded-xl text-xs font-bold border transition flex items-center space-x-1.5 ${
                      isSelected
                        ? 'bg-boutique-600 text-white border-boutique-600 shadow-2xs'
                        : 'bg-white text-stone-800 border-stone-300 hover:bg-stone-50'
                    }`}
                  >
                    <span>{sz}</span>
                    <span
                      className={`text-[10px] font-black px-1 rounded-full ${
                        isSelected ? 'bg-white/30 text-white' : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity Adjustment Stepper */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">
              2. Unit Adjustment (Add or Deduct):
            </label>
            <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200 flex items-center justify-between">
              <div className="text-left">
                <span className="text-[11px] text-stone-500 font-semibold block">
                  Current Stock: <strong className="text-stone-900">{currentStock} pcs</strong>
                </span>
                <span className="text-xs font-black text-boutique-700 block">
                  New Total: {projectedStock} pcs
                </span>
              </div>

              {/* Steppers */}
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setDelta((prev) => prev - 1);
                  }}
                  className="w-9 h-9 rounded-xl bg-white border border-stone-300 text-stone-800 font-black flex items-center justify-center hover:bg-stone-100 active-press shadow-2xs"
                >
                  <Minus className="w-4 h-4" />
                </button>

                <span
                  className={`w-12 text-center text-sm font-black ${
                    delta > 0
                      ? 'text-emerald-700'
                      : delta < 0
                      ? 'text-red-700'
                      : 'text-stone-700'
                  }`}
                >
                  {delta > 0 ? `+${delta}` : delta}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setDelta((prev) => prev + 1);
                  }}
                  className="w-9 h-9 rounded-xl bg-white border border-stone-300 text-stone-800 font-black flex items-center justify-center hover:bg-stone-100 active-press shadow-2xs"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Reason Dropdown / Buttons */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">
              3. Reason for Adjustment:
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {ADJUSTMENT_REASONS.map((r) => {
                const isSel = reason === r.id;
                return (
                  <button
                    type="button"
                    key={r.id}
                    onClick={() => {
                      playTapSound();
                      setReason(r.id);
                    }}
                    className={`py-2 px-1.5 rounded-xl text-[11px] font-bold border text-center transition ${
                      isSel
                        ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                        : 'bg-stone-50 text-stone-700 border-stone-200'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Note */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700">
              Note (e.g., Stained on display, counted 2 extra in box...):
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Broken zipper, window display stain..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
            />
          </div>

          {/* Recent Audit Adjustments History */}
          {recentAdjustments.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-stone-200">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                Recent Audit History:
              </span>
              <div className="space-y-1">
                {recentAdjustments.slice(0, 3).map((adj) => (
                  <div
                    key={adj.id}
                    className="p-1.5 rounded-lg bg-stone-50 text-[11px] flex items-center justify-between text-stone-600 border border-stone-100"
                  >
                    <span>
                      Size {adj.size}: <strong className={adj.delta > 0 ? 'text-emerald-700' : 'text-red-700'}>{adj.delta > 0 ? `+${adj.delta}` : adj.delta}</strong> [{adj.reason}]
                    </span>
                    <span className="text-[10px] text-stone-400">
                      {new Date(adj.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setStockCorrectionModal(null)}
              className="flex-1 py-3 px-4 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-100 active-press transition min-h-[48px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-3 px-4 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white text-xs font-black shadow-md shadow-boutique-600/30 active-press transition flex items-center justify-center space-x-1.5 min-h-[48px]"
            >
              {isCashierMode ? <Lock className="w-4 h-4 text-amber-300 mr-1" /> : <CheckCircle className="w-4 h-4" />}
              <span>{isCashierMode ? 'Owner PIN to Adjust' : 'Apply Adjustment'}</span>
            </button>
          </div>
        </form>

        <OwnerPinOverrideModal
          isOpen={pinModalOpen}
          onClose={() => setPinModalOpen(false)}
          onSuccess={() => {
            setPinModalOpen(false);
            applyCorrection();
          }}
          title="የዕቃ ክምችት ማስተካከያ ፈቃድ (Stock Adjustment Authorization)"
          subtitle="የዕቃ ብዛት ለመቀየር ወይም ጉዳት ለመመዝገብ የባለቤቱን 4-አሃዝ ፒን ያስገቡ"
          actionLabel="Authorize Stock Adjustment"
        />
      </div>
    </div>
  );
}
