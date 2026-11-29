import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import {
  X,
  Plus,
  Truck,
  ShoppingBag,
  Building2,
  Coffee,
  CheckCircle,
  Banknote,
  Smartphone
} from 'lucide-react';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, formatETB } from '../utils/constants';
import { playTapSound, playWarningSound } from '../utils/sound';

export default function AddExpenseModal({ isOpen, onClose }) {
  const { addExpense } = useStore();

  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0].id);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS.CASH);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const amountNum = Number(amount);
    if (!amountNum || amountNum <= 0) {
      setError('Please enter a valid expense amount in ETB');
      playWarningSound();
      return;
    }

    addExpense({
      amount: amountNum,
      category,
      note: note.trim() || EXPENSE_CATEGORIES.find((c) => c.id === category)?.label || 'General expense',
      paymentMethod
    });

    setAmount('');
    setNote('');
    setError('');
    onClose();
  };

  const getCategoryIcon = (iconName) => {
    switch (iconName) {
      case 'Truck':
        return Truck;
      case 'ShoppingBag':
        return ShoppingBag;
      case 'Building2':
        return Building2;
      case 'Coffee':
      default:
        return Coffee;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-boutique-100 text-boutique-700 flex items-center justify-center font-bold">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Log Daily Store Expense
              </h2>
              <p className="text-xs text-stone-500">
                Directly reduces your net pocket profit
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
          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs font-semibold border border-red-200">
              {error}
            </div>
          )}

          {/* 4 Fast Presets */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">
              Expense Preset Category:
            </label>
            <div className="grid grid-cols-2 gap-2">
              {EXPENSE_CATEGORIES.map((cat) => {
                const Icon = getCategoryIcon(cat.icon);
                const isSel = category === cat.id;

                return (
                  <button
                    type="button"
                    key={cat.id}
                    onClick={() => {
                      playTapSound();
                      setCategory(cat.id);
                    }}
                    className={`p-2.5 rounded-2xl border text-left transition flex items-center space-x-2 active-press ${
                      isSel
                        ? 'bg-boutique-600 text-white border-boutique-600 shadow-2xs'
                        : 'bg-stone-50 text-stone-800 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    <div
                      className={`p-1.5 rounded-xl ${
                        isSel ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs truncate">{cat.label}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Amount in ETB */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">
              Amount Spent (ETB) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-3 text-xs font-black text-stone-400">
                ETB
              </span>
              <input
                type="number"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setError('');
                }}
                placeholder="0.00"
                className="w-full pl-12 pr-4 py-2.5 rounded-xl border border-stone-300 text-base font-black focus:outline-hidden focus:ring-2 focus:ring-boutique-500 bg-white"
                autoFocus
              />
            </div>

            {/* Quick Amount Buttons */}
            <div className="flex space-x-1.5 pt-0.5">
              {[50, 100, 150, 300, 500].map((amt) => (
                <button
                  type="button"
                  key={amt}
                  onClick={() => {
                    playTapSound();
                    setAmount(String(amt));
                  }}
                  className="text-[11px] font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 px-2 py-1 rounded-lg border border-stone-200"
                >
                  +{amt}
                </button>
              ))}
            </div>
          </div>

          {/* Paid From Source */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">
              Paid Out From:
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: PAYMENT_METHODS.CASH, label: 'Store Cash', icon: Banknote },
                { id: PAYMENT_METHODS.TELEBIRR, label: 'Telebirr', icon: Smartphone },
                { id: PAYMENT_METHODS.CBE_BIRR, label: 'CBE Birr', icon: Building2 }
              ].map((m) => {
                const Icon = m.icon;
                const isSel = paymentMethod === m.id;
                return (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => {
                      playTapSound();
                      setPaymentMethod(m.id);
                    }}
                    className={`py-2 px-1 rounded-xl text-xs font-bold flex items-center justify-center space-x-1 border transition ${
                      isSel
                        ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                        : 'bg-stone-50 text-stone-700 border-stone-200'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Short Note */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700">
              Note / Description (Optional):
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Porter Hamali for Shein cargo, Pink festal..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
            />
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
              className="flex-1 py-3 px-4 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white text-xs font-black shadow-md shadow-boutique-600/30 active-press transition flex items-center justify-center space-x-1.5 min-h-[48px]"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Log Expense</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
