import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import {
  X,
  Tag,
  AlertTriangle,
  TrendingDown,
  CheckCircle,
  Clock,
  Sparkles,
  ShieldAlert
} from 'lucide-react';
import { formatETB, formatProfitMargin } from '../utils/constants';
import { playTapSound, playWarningSound, playSuccessChime } from '../utils/sound';

export default function ClearancePriceModal() {
  const { clearanceModal, setClearanceModal, applyClearancePrice } = useStore();

  const prod = clearanceModal;
  const originalPrice = prod?.sellPrice || 0;
  const costPrice = prod?.costPrice || 0;

  // Default suggested 20% discount
  const defaultSuggested = Math.max(costPrice + 50, Math.round(originalPrice * 0.8));
  const [clearancePrice, setClearancePrice] = useState('');

  if (!clearanceModal) return null;

  const activePrice = clearancePrice === '' ? defaultSuggested : Math.max(0, Number(clearancePrice) || 0);
  const profitStats = formatProfitMargin(activePrice, costPrice);
  const isBelowCost = activePrice < costPrice;

  // Calculate days since creation or last sold
  const createdDate = new Date(prod.createdAt || Date.now());
  const daysAging = Math.max(1, Math.round((Date.now() - createdDate.getTime()) / 86400000));

  const applyPreset = (discountPercent) => {
    playTapSound();
    const discounted = Math.round(originalPrice * (1 - discountPercent / 100));
    const safePrice = Math.max(costPrice + 20, discounted);
    setClearancePrice(String(safePrice));
  };

  const handleApply = (e) => {
    e.preventDefault();
    if (isBelowCost) {
      playWarningSound();
      return;
    }

    applyClearancePrice(prod.id, activePrice);
    playSuccessChime();
    setClearanceModal(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-amber-50/80">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center font-bold">
              <Tag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Create Clearance Price
              </h2>
              <p className="text-xs text-amber-900 font-semibold">
                Slow-moving inventory ({daysAging} days in stock)
              </p>
            </div>
          </div>
          <button
            onClick={() => setClearanceModal(null)}
            className="w-8 h-8 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center hover:bg-stone-300 active-press transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleApply} className="p-5 space-y-4 overflow-y-auto">
          {/* Product Meta Card */}
          <div className="flex items-center space-x-3 p-3 bg-stone-50 rounded-2xl border border-stone-200">
            <img
              src={prod.image}
              alt={prod.name}
              className="w-12 h-12 rounded-xl object-cover bg-white border border-stone-200 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 uppercase">
                {daysAging} Days Unsold
              </span>
              <h3 className="font-extrabold text-xs text-stone-900 truncate mt-0.5">
                {prod.name}
              </h3>
              <p className="text-[11px] text-stone-500">
                Original Retail: <strong className="text-stone-800">{formatETB(originalPrice)}</strong>
              </p>
            </div>
          </div>

          {/* Pricing Floor & Clearance Input */}
          <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-500 font-semibold">
                Wholesale Cost Floor:
              </span>
              <span className="font-black text-stone-900 bg-stone-200 px-2 py-0.5 rounded-lg">
                {formatETB(costPrice)}
              </span>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-stone-700 block">
                New Clearance Selling Price (ETB):
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-3 text-xs font-black text-stone-400">
                  ETB
                </span>
                <input
                  type="number"
                  value={clearancePrice === '' ? defaultSuggested : clearancePrice}
                  onChange={(e) => setClearancePrice(e.target.value)}
                  min={costPrice}
                  className="w-full pl-12 pr-4 py-2.5 rounded-xl border border-amber-400 text-base font-black focus:outline-hidden focus:ring-2 focus:ring-amber-500 bg-white text-stone-900"
                  autoFocus
                />
              </div>
            </div>

            {/* Quick Discount Presets */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                Suggested Clearance Discounts:
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: '-15%', pct: 15 },
                  { label: '-25%', pct: 25 },
                  { label: '-35%', pct: 35 },
                  { label: 'At Cost', pct: Math.round(((originalPrice - costPrice) / originalPrice) * 100) }
                ].map((p, i) => (
                  <button
                    type="button"
                    key={i}
                    onClick={() => applyPreset(p.pct)}
                    className="py-1.5 px-1 rounded-xl text-xs font-bold bg-white hover:bg-amber-100 text-stone-800 border border-stone-200 active-press transition"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Profit & Safety Floor Alert */}
            <div
              className={`p-2.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
                isBelowCost
                  ? 'bg-red-50 text-red-800 border-red-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {isBelowCost ? (
                <div className="flex items-center space-x-1.5">
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                  <span>BLOCKED: Price cannot go below wholesale cost ({formatETB(costPrice)})!</span>
                </div>
              ) : (
                <>
                  <span>Remaining Unit Profit:</span>
                  <span className="font-black text-sm">
                    +{formatETB(profitStats.profit)} ({profitStats.marginPercent}%)
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="pt-2 flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setClearanceModal(null)}
              className="flex-1 py-3 px-4 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-100 active-press transition min-h-[48px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBelowCost}
              className="flex-1 py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-black shadow-md shadow-amber-600/30 active-press transition flex items-center justify-center space-x-1.5 min-h-[48px]"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Apply Clearance ({formatETB(activePrice)})</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
