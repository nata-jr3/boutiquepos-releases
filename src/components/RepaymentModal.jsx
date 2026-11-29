import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import { X, CheckCircle, Smartphone, Building2, Banknote, User, Phone, ArrowRight, Send } from 'lucide-react';
import { PAYMENT_METHODS, formatETB } from '../utils/constants';
import { playTapSound, playWarningSound } from '../utils/sound';

export default function RepaymentModal() {
  const { repaymentModal, setRepaymentModal, recordRepayment } = useStore();
  const { currentTenant } = useTenant();

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState(PAYMENT_METHODS.TELEBIRR);
  const [note, setNote] = useState('');

  if (!repaymentModal) return null;

  const currentDebt = repaymentModal.debtAmount || 0;
  const currentPaid = repaymentModal.paidAmount || 0;

  // Initialize or default to full remaining balance
  const activeAmount = amount === '' ? currentDebt : Math.max(0, Number(amount) || 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (activeAmount <= 0) {
      playWarningSound();
      return;
    }

    recordRepayment(repaymentModal.id, activeAmount, method, note);
    setRepaymentModal(null);
    setAmount('');
    setNote('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-amber-50/80">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center font-bold">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Record Debt Repayment (Idda)
              </h2>
              <p className="text-xs text-amber-900 font-semibold">
                {repaymentModal.customerName || 'Customer'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setRepaymentModal(null)}
            className="w-8 h-8 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center hover:bg-stone-300 active-press transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Debt Summary Banner */}
          <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-stone-500 font-medium block">Total Sale:</span>
              <span className="font-black text-stone-900 text-sm">
                {formatETB(repaymentModal.totalRevenue)}
              </span>
            </div>
            <div>
              <span className="text-stone-500 font-medium block">Paid So Far:</span>
              <span className="font-black text-emerald-700 text-sm">
                {formatETB(currentPaid)}
              </span>
            </div>
            <div className="col-span-2 pt-1 border-t border-stone-200 flex items-center justify-between">
              <span className="font-bold text-amber-900">Current Outstanding:</span>
              <span className="font-black text-amber-900 text-base">
                {formatETB(currentDebt)}
              </span>
            </div>
          </div>

          {/* Amount Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-700">
                Repayment Amount (ETB) <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setAmount(String(currentDebt))}
                className="text-[11px] font-bold text-boutique-600 underline"
              >
                Pay Full Balance
              </button>
            </div>
            <input
              type="number"
              value={amount === '' ? currentDebt : amount}
              onChange={(e) => setAmount(e.target.value)}
              max={currentDebt}
              min={1}
              required
              className="w-full px-3.5 py-3 rounded-xl border border-stone-300 text-base font-black focus:outline-hidden focus:ring-2 focus:ring-boutique-500 bg-white"
            />
            {/* Quick Presets */}
            <div className="flex space-x-1.5 pt-1">
              {[
                { label: 'Full', val: currentDebt },
                { label: '500 ETB', val: Math.min(currentDebt, 500) },
                { label: '200 ETB', val: Math.min(currentDebt, 200) }
              ].map((p, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => setAmount(String(p.val))}
                  className="text-[11px] font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 px-2.5 py-1 rounded-lg border border-stone-200"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-700">
              Payment Channel Received:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: PAYMENT_METHODS.TELEBIRR, label: 'Telebirr', icon: Smartphone, color: 'text-sky-700' },
                { id: PAYMENT_METHODS.CASH, label: 'Cash', icon: Banknote, color: 'text-emerald-700' },
                { id: PAYMENT_METHODS.CBE_BIRR, label: 'CBE Birr', icon: Building2, color: 'text-purple-700' }
              ].map((m) => {
                const Icon = m.icon;
                const isSel = method === m.id;
                return (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => {
                      playTapSound();
                      setMethod(m.id);
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center space-y-1 border transition ${
                      isSel
                        ? 'bg-boutique-600 text-white border-boutique-600 shadow-xs'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Short Note */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700">
              Note / Reference (Optional):
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Sent via Telebirr transfer, transaction ref..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
            />
          </div>

          {/* Quick Telegram Debt Reminder Action */}
          <button
            type="button"
            onClick={() => {
              playTapSound();
              const customerName = repaymentModal.customerName || 'ውድ ደንበኛ';
              const shopName = currentTenant?.shopName || 'ሱቃችን';
              const remainingDebt = currentDebt;
              const storePhone = currentTenant?.phone || '';
              const text = `ሰላም ${customerName}፣ ከ${shopName} የወሰዱት ቀሪ ዕዳ ${remainingDebt} ETB መኖሩን በአክብሮት እናስታውሳለን። ክፍያውን በቴሌብር መፈጸም ይችላሉ: ${storePhone}። እናመሰግናለን!`;
              const shareUrl = `https://t.me/share/url?url=&text=${encodeURIComponent(text)}`;
              window.open(shareUrl, '_blank', 'noopener,noreferrer');
            }}
            className="w-full py-2.5 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 text-xs font-bold flex items-center justify-center space-x-1.5 transition active-press"
          >
            <Send className="w-3.5 h-3.5 text-sky-600" />
            <span>📩 በቴሌግራም አስታውስ (Send Telegram Reminder)</span>
          </button>

          <div className="pt-2 flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setRepaymentModal(null)}
              className="flex-1 py-3 px-4 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold hover:bg-stone-100 active-press transition min-h-[48px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md shadow-emerald-700/30 active-press transition flex items-center justify-center space-x-1.5 min-h-[48px]"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Record {formatETB(activeAmount)}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
