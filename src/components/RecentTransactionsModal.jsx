import React from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import {
  X,
  History,
  RotateCcw,
  Eye,
  Receipt,
  UserCheck,
  RefreshCw,
  Clock
} from 'lucide-react';
import { PAYMENT_METHOD_CONFIG, formatETB } from '../utils/constants';
import { playTapSound } from '../utils/sound';

export default function RecentTransactionsModal({ isOpen, onClose }) {
  const {
    transactions,
    setReceiptModal,
    setReturnExchangeModal,
    voidTransaction
  } = useStore();

  const { isCashierMode } = useTenant();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-boutique-100 text-boutique-700 flex items-center justify-center font-bold">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Recent Sales & Returns
              </h2>
              <p className="text-xs text-stone-500">
                Quick returns, exchanges & receipts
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

        {/* Transactions List */}
        <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
          {transactions.length === 0 ? (
            <div className="p-8 text-center text-stone-400 space-y-1">
              <History className="w-8 h-8 mx-auto text-stone-300" />
              <p className="text-xs font-bold text-stone-700">No transactions recorded yet</p>
            </div>
          ) : (
            transactions.map((tx) => {
              const config = PAYMENT_METHOD_CONFIG[tx.paymentMethod] || {
                label: tx.paymentMethod,
                badgeClass: 'bg-stone-100 text-stone-800'
              };

              return (
                <div
                  key={tx.id}
                  className={`p-3 bg-white rounded-2xl border transition shadow-2xs space-y-2 ${
                    tx.isVoided
                      ? 'border-stone-200 opacity-60 bg-stone-50'
                      : 'border-stone-200 hover:border-boutique-300'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                        <span className="font-black text-stone-900 text-xs">
                          {tx.receiptNumber}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${config.badgeClass}`}
                        >
                          {config.label}
                        </span>
                        {tx.isVoided && (
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-red-100 text-red-700">
                            VOIDED
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        {new Date(tx.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                        {tx.customerName && ` • ${tx.customerName}`}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="font-black text-stone-900 text-xs">
                        {formatETB(tx.totalRevenue)}
                      </span>
                      {!tx.isVoided && !isCashierMode && (
                        <p className="text-[10px] font-bold text-emerald-600">
                          +{formatETB(tx.totalProfit)} profit
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Items summary */}
                  <div className="text-[11px] text-stone-600 truncate bg-stone-50 p-1.5 rounded-lg border border-stone-100">
                    {tx.items
                      .map((i) => `${i.productName} (${i.size}) ×${i.quantity}`)
                      .join(' • ')}
                  </div>

                  {/* Action buttons */}
                  {!tx.isVoided && (
                    <div className="flex items-center justify-end space-x-2 pt-1 border-t border-stone-100 text-xs font-bold">
                      {/* Return / Exchange Button (Owner Protected) */}
                      {!isCashierMode && (
                        <button
                          onClick={() => {
                            playTapSound();
                            setReturnExchangeModal(tx);
                            onClose();
                          }}
                          className="text-boutique-700 hover:text-boutique-900 bg-boutique-50 px-2.5 py-1 rounded-lg flex items-center space-x-1 active-press"
                        >
                          <RefreshCw className="w-3 h-3 text-boutique-600" />
                          <span>Return / Exchange</span>
                        </button>
                      )}

                      {/* View Receipt */}
                      <button
                        onClick={() => {
                          playTapSound();
                          setReceiptModal(tx);
                          onClose();
                        }}
                        className="text-stone-600 hover:text-stone-900 px-2 py-1 flex items-center space-x-1 active-press"
                      >
                        <Eye className="w-3 h-3 text-stone-500" />
                        <span>Receipt</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
