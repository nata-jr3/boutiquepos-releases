import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import {
  X,
  Home,
  Calendar,
  CheckCircle,
  ToggleLeft,
  ToggleRight,
  DollarSign,
  Info,
  Building
} from 'lucide-react';
import { formatETB } from '../utils/constants';
import { playTapSound, playSuccessChime } from '../utils/sound';

export default function RentSettingsModal({ isOpen, onClose }) {
  const { rentSettings, updateRentSettings, addExpense, showToast } = useStore();

  const [rentAmount, setRentAmount] = useState(String(rentSettings.rentAmount || 15000));
  const [rentDueDay, setRentDueDay] = useState(rentSettings.rentDueDay || 25);
  const [autoLogRent, setAutoLogRent] = useState(rentSettings.autoLogRent ?? true);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const amountNum = Math.max(0, Number(rentAmount) || 0);

    updateRentSettings({
      rentAmount: amountNum,
      rentDueDay: Number(rentDueDay),
      autoLogRent
    });

    playSuccessChime();
    showToast(`Shop rent settings saved: ${formatETB(amountNum)} due on day ${rentDueDay} of each month.`, 'success');
    onClose();
  };

  const handleManualLogThisMonth = () => {
    playTapSound();
    const amountNum = Math.max(0, Number(rentAmount) || 0);
    const monthName = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });

    addExpense({
      amount: amountNum,
      category: 'utilities',
      note: `Monthly Shop Rent - ${monthName}`,
      paymentMethod: 'cash'
    });

    showToast(`Logged ${formatETB(amountNum)} for ${monthName} shop rent!`, 'success');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-amber-50/80">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center font-bold">
              <Home className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Shop Rent Settings & Calendar Reminder
              </h2>
              <p className="text-xs text-amber-900 font-semibold">
                Monthly boutique rent configuration
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center hover:bg-stone-300 active-press transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Rent Amount */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700 block">
              Monthly Shop Rent (ETB) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-3 text-xs font-black text-stone-400">
                ETB
              </span>
              <input
                type="number"
                value={rentAmount}
                onChange={(e) => setRentAmount(e.target.value)}
                placeholder="e.g. 15000"
                required
                className="w-full pl-12 pr-4 py-2.5 rounded-xl border border-stone-300 font-black text-base bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {/* Quick Presets */}
            <div className="flex space-x-1.5 pt-0.5">
              {[8000, 12000, 15000, 20000, 25000].map((amt) => (
                <button
                  type="button"
                  key={amt}
                  onClick={() => {
                    playTapSound();
                    setRentAmount(String(amt));
                  }}
                  className="text-[11px] font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 px-2 py-1 rounded-lg border border-stone-200"
                >
                  {amt / 1000}k
                </button>
              ))}
            </div>
          </div>

          {/* Rent Due Day Dropdown 1-31 */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700 block">
              Monthly Rent Due Day:
            </label>
            <select
              value={rentDueDay}
              onChange={(e) => setRentDueDay(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 font-bold text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            >
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                <option key={day} value={day}>
                  {day}{day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'} of every month
                </option>
              ))}
            </select>
          </div>

          {/* Auto-log rent as expense toggle */}
          <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 flex items-center justify-between">
            <div className="pr-3">
              <p className="font-extrabold text-xs text-stone-900">
                Auto-Log Rent on Due Date
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Automatically records rent under store expenses when the due date arrives.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setAutoLogRent(!autoLogRent);
              }}
              className="text-stone-700 focus:outline-hidden active-press shrink-0"
              aria-label="Toggle auto log rent"
            >
              {autoLogRent ? (
                <ToggleRight className="w-9 h-9 text-amber-600" />
              ) : (
                <ToggleLeft className="w-9 h-9 text-stone-400" />
              )}
            </button>
          </div>

          {/* Calendar Display Preview */}
          <div className="p-3 bg-amber-50/70 rounded-2xl border border-amber-200 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center space-x-1.5 font-bold">
              <Calendar className="w-4 h-4 text-amber-700" />
              <span>Calendar Reminder Preview:</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              On the <strong>{rentDueDay}{rentDueDay === 1 ? 'st' : rentDueDay === 2 ? 'nd' : rentDueDay === 3 ? 'rd' : 'th'}</strong> of every month, your calendar displays an eye-catching alert badge:
            </p>
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-red-600 text-white font-black text-xs shadow-xs">
              <span>🏠 Rent Due: {formatETB(Number(rentAmount) || 0)}</span>
            </div>
          </div>

          {/* Log Rent Now Button */}
          <div className="pt-1">
            <button
              type="button"
              onClick={handleManualLogThisMonth}
              className="w-full py-2.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold border border-stone-300 flex items-center justify-center space-x-1.5 active-press transition"
            >
              <Building className="w-4 h-4 text-stone-600" />
              <span>Log Rent as Paid Today ({formatETB(Number(rentAmount) || 0)})</span>
            </button>
          </div>

          <div className="pt-2 flex items-center space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-100 active-press transition min-h-[48px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shadow-md shadow-amber-600/30 active-press transition flex items-center justify-center space-x-1.5 min-h-[48px]"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Save Rent Settings</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
