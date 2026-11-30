import React, { useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import OwnerPinOverrideModal from './OwnerPinOverrideModal';
import {
  X,
  History,
  Eye,
  RefreshCw,
  Search,
  RotateCcw
} from 'lucide-react';
import { PAYMENT_METHOD_CONFIG, formatETB } from '../utils/constants';
import { playTapSound } from '../utils/sound';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'paid', label: 'Paid' },
  { id: 'credit', label: 'Debt / Credit' },
  { id: 'returned', label: 'Returns' },
  { id: 'voided', label: 'Voided' }
];

export default function RecentTransactionsModal({ isOpen, onClose }) {
  const {
    transactions,
    setReceiptModal,
    setReturnExchangeModal,
    voidTransaction
  } = useStore();

  const { isCashierMode } = useTenant();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [pendingVoidId, setPendingVoidId] = useState(null);
  const [voidPinOpen, setVoidPinOpen] = useState(false);

  const filteredTransactions = useMemo(() => {
    return (transactions || []).filter((tx) => {
      if (statusFilter === 'paid' && (tx.isVoided || tx.debtAmount > 0)) return false;
      if (statusFilter === 'credit' && (tx.isVoided || !(tx.debtAmount > 0 || tx.paymentMethod === 'credit'))) return false;
      if (statusFilter === 'returned' && (!tx.returns || tx.returns.length === 0)) return false;
      if (statusFilter === 'voided' && !tx.isVoided) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesReceipt = String(tx.receiptNumber || '').toLowerCase().includes(q);
        const matchesCustomer =
          String(tx.customerName || '').toLowerCase().includes(q) ||
          String(tx.customerPhone || '').toLowerCase().includes(q);
        const matchesItem = (tx.items || []).some((i) =>
          String(i.productName || i.name || '').toLowerCase().includes(q)
        );
        return matchesReceipt || matchesCustomer || matchesItem;
      }
      return true;
    });
  }, [transactions, statusFilter, searchQuery]);

  if (!isOpen) return null;

  const handleVoidClick = (txId) => {
    if (isCashierMode) {
      setPendingVoidId(txId);
      setVoidPinOpen(true);
      return;
    }
    voidTransaction(txId);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-boutique-100 text-boutique-700 flex items-center justify-center font-bold">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Transaction History, Returns &amp; Exchanges
              </h2>
              <p className="text-xs text-stone-500">
                {filteredTransactions.length} matching receipts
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

        {/* Search & Filter Bar */}
        <div className="p-3.5 border-b border-stone-200 bg-white space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search receipt #POS..., customer name, phone, or item..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
            />
          </div>

          <div className="flex items-center space-x-1.5 overflow-x-auto hide-scrollbar">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setStatusFilter(tab.id);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition ${
                  statusFilter === tab.id
                    ? 'bg-boutique-600 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Transactions List */}
        <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
          {filteredTransactions.length === 0 ? (
            <div className="p-8 text-center text-stone-400 space-y-1">
              <History className="w-8 h-8 mx-auto text-stone-300" />
              <p className="text-xs font-bold text-stone-700">No matching transactions</p>
            </div>
          ) : (
            filteredTransactions.map((tx) => {
              const config = PAYMENT_METHOD_CONFIG[tx.paymentMethod] || {
                label: tx.paymentMethod,
                badgeClass: 'bg-stone-100 text-stone-800 border-stone-200'
              };
              const hasReturns = Array.isArray(tx.returns) && tx.returns.length > 0;

              return (
                <div
                  key={tx.id}
                  className={`p-3 bg-white rounded-2xl border transition shadow-2xs space-y-2 ${
                    tx.isVoided
                      ? 'border-stone-200 opacity-60 bg-stone-50'
                      : 'border-stone-200 hover:border-boutique-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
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
                        {hasReturns && (
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800">
                            RETURNED
                          </span>
                        )}
                        {tx.isVoided && (
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-red-100 text-red-700">
                            VOIDED
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        {new Date(tx.timestamp).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                        {tx.customerName && ` • ${tx.customerName}`}
                        {tx.cashierName && ` • ${tx.cashierName}`}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-black text-stone-900 text-xs">
                        {formatETB(tx.totalRevenue)}
                      </span>
                      {tx.discountTotal > 0 && (
                        <p className="text-[10px] font-bold text-amber-700">
                          -{formatETB(tx.discountTotal)} disc
                        </p>
                      )}
                      {!tx.isVoided && !isCashierMode && (
                        <p className="text-[10px] font-bold text-emerald-600">
                          +{formatETB(tx.totalProfit)} profit
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Items summary */}
                  <div className="text-[11px] text-stone-600 truncate bg-stone-50 p-1.5 rounded-lg border border-stone-100">
                    {(tx.items || [])
                      .map((i) => `${i.productName || i.name} (${i.size}) ×${i.quantity}`)
                      .join(' • ')}
                  </div>

                  {/* Action buttons */}
                  {!tx.isVoided && (
                    <div className="flex items-center justify-end space-x-2 pt-1 border-t border-stone-100 text-xs font-bold">
                      {/* Return / Exchange Button (Uses Owner PIN automatically in Cashier Mode) */}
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

                      {/* Void Sale Button */}
                      <button
                        onClick={() => handleVoidClick(tx.id)}
                        className="text-rose-700 hover:text-rose-900 bg-rose-50 px-2.5 py-1 rounded-lg flex items-center space-x-1 active-press"
                      >
                        <RotateCcw className="w-3 h-3 text-rose-600" />
                        <span>Void</span>
                      </button>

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

      <OwnerPinOverrideModal
        isOpen={voidPinOpen}
        onClose={() => {
          setVoidPinOpen(false);
          setPendingVoidId(null);
        }}
        actionLabel="Authorize Void Transaction"
        onSuccess={() => {
          setVoidPinOpen(false);
          if (pendingVoidId) {
            voidTransaction(pendingVoidId);
            setPendingVoidId(null);
          }
        }}
      />
    </div>
  );
}
