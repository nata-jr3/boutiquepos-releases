import React, { useState, useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import {
  UserCheck,
  Search,
  PhoneCall,
  CheckCircle,
  Calendar,
  AlertCircle,
  PlusCircle,
  Clock,
  Sparkles,
  ArrowRight,
  Send
} from 'lucide-react';
import { formatETB } from '../utils/constants';
import { playTapSound } from '../utils/sound';

export default function DebtBookView() {
  const { transactions, setRepaymentModal } = useStore();
  const { currentTenant } = useTenant();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('active'); // 'all' | 'active' | 'settled'

  const handleSendTelegramReminder = (tx) => {
    playTapSound();
    const customerName = tx.customerName || 'ውድ ደንበኛ';
    const shopName = currentTenant?.shopName || 'ሱቃችን';
    const remainingDebt = tx.debtAmount || 0;
    const storePhone = currentTenant?.phone || '';

    const text = `ሰላም ${customerName}፣ ከ${shopName} የወሰዱት ቀሪ ዕዳ ${remainingDebt} ETB መኖሩን በአክብሮት እናስታውሳለን። ክፍያውን በቴሌብር መፈጸም ይችላሉ: ${storePhone}። እናመሰግናለን!`;
    const shareUrl = `https://t.me/share/url?url=&text=${encodeURIComponent(text)}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  };

  // Filter credit transactions
  const creditTransactions = useMemo(() => {
    return transactions.filter(
      (t) => t.paymentMethod === 'credit' || (t.debtAmount !== undefined && t.debtAmount > 0) || (t.repayments && t.repayments.length > 0)
    );
  }, [transactions]);

  const filteredDebts = useMemo(() => {
    return creditTransactions.filter((tx) => {
      // Status filter
      if (statusFilter === 'active' && tx.isPaid) return false;
      if (statusFilter === 'settled' && !tx.isPaid) return false;

      // Search filter
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesName = tx.customerName?.toLowerCase().includes(q);
        const matchesPhone = tx.customerPhone?.toLowerCase().includes(q);
        const matchesItems = tx.items.some((i) => i.productName.toLowerCase().includes(q));
        return matchesName || matchesPhone || matchesItems;
      }

      return true;
    });
  }, [creditTransactions, statusFilter, search]);

  const totalOutstanding = creditTransactions
    .filter((t) => !t.isPaid)
    .reduce((sum, t) => sum + (t.debtAmount || 0), 0);

  const totalCollectedOnDebt = creditTransactions.reduce(
    (sum, t) => sum + (t.paidAmount || 0),
    0
  );

  return (
    <div className="space-y-3">
      {/* Debt Book KPI Banner */}
      <div className="bg-gradient-to-br from-amber-900 to-amber-950 text-white rounded-3xl p-4 shadow-soft space-y-3">
        <div className="flex items-center justify-between text-xs text-amber-200 font-semibold">
          <span className="flex items-center space-x-1.5">
            <UserCheck className="w-4 h-4 text-amber-300" />
            <span>Customer Debt Book ("Idda / Loan")</span>
          </span>
          <span className="bg-amber-800/80 px-2 py-0.5 rounded-full text-amber-200 font-bold">
            {creditTransactions.filter((t) => !t.isPaid).length} Active Debtors
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="p-2.5 rounded-2xl bg-white/10 border border-white/10">
            <span className="text-[10px] text-amber-200 font-bold uppercase tracking-wider block">
              Total Outstanding Debt
            </span>
            <span className="text-base font-black text-amber-300 mt-0.5 block">
              {formatETB(totalOutstanding)}
            </span>
          </div>

          <div className="p-2.5 rounded-2xl bg-white/10 border border-white/10">
            <span className="text-[10px] text-amber-200 font-bold uppercase tracking-wider block">
              Total Repaid / Collected
            </span>
            <span className="text-base font-black text-emerald-400 mt-0.5 block">
              {formatETB(totalCollectedOnDebt)}
            </span>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search debtor name, phone, item..."
            className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-stone-200 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-amber-500 shadow-2xs"
          />
        </div>

        {/* Filter Tabs */}
        <div className="flex space-x-1 p-1 bg-stone-200/80 rounded-xl text-xs font-bold">
          <button
            onClick={() => {
              playTapSound();
              setStatusFilter('active');
            }}
            className={`flex-1 py-1.5 rounded-lg transition-all active-press ${
              statusFilter === 'active'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Active Debts ({creditTransactions.filter((t) => !t.isPaid).length})
          </button>
          <button
            onClick={() => {
              playTapSound();
              setStatusFilter('settled');
            }}
            className={`flex-1 py-1.5 rounded-lg transition-all active-press ${
              statusFilter === 'settled'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Fully Settled ({creditTransactions.filter((t) => t.isPaid).length})
          </button>
          <button
            onClick={() => {
              playTapSound();
              setStatusFilter('all');
            }}
            className={`flex-1 py-1.5 rounded-lg transition-all active-press ${
              statusFilter === 'all'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            All ({creditTransactions.length})
          </button>
        </div>
      </div>

      {/* Debtors List Cards */}
      <div className="space-y-2.5">
        {filteredDebts.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-3xl border border-stone-200 space-y-2">
            <UserCheck className="w-10 h-10 text-stone-300 mx-auto" />
            <p className="font-bold text-sm text-stone-800">No debt records found</p>
            <p className="text-xs text-stone-500 max-w-xs mx-auto">
              {statusFilter === 'active'
                ? 'No outstanding customer debts! All credit sales have been settled.'
                : 'No matching records found for this filter.'}
            </p>
          </div>
        ) : (
          filteredDebts.map((tx) => {
            const isSettled = tx.isPaid || (tx.debtAmount !== undefined && tx.debtAmount <= 0);

            return (
              <div
                key={tx.id}
                className={`p-3.5 rounded-3xl border transition shadow-2xs space-y-2.5 ${
                  isSettled
                    ? 'bg-emerald-50/50 border-emerald-200'
                    : 'bg-white border-amber-200'
                }`}
              >
                {/* Top Row: Customer Name, Status Badge, Phone */}
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="font-extrabold text-stone-900 text-sm">
                        {tx.customerName || 'Anonymous Customer'}
                      </h3>
                      {isSettled ? (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center space-x-1">
                          <CheckCircle className="w-3 h-3 text-emerald-600" />
                          <span>Fully Settled</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 animate-soft-pulse">
                          Active Debt
                        </span>
                      )}
                    </div>

                    {tx.customerPhone && (
                      <a
                        href={`tel:${tx.customerPhone}`}
                        className="inline-flex items-center space-x-1 text-xs text-boutique-600 font-semibold mt-0.5"
                      >
                        <PhoneCall className="w-3 h-3 text-boutique-500" />
                        <span>{tx.customerPhone}</span>
                      </a>
                    )}
                  </div>

                  {/* Outstanding Balance */}
                  <div className="text-right">
                    <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                      {isSettled ? 'Settled Total' : 'Balance Due'}
                    </span>
                    <span
                      className={`text-base font-black ${
                        isSettled ? 'text-emerald-700' : 'text-amber-950'
                      }`}
                    >
                      {formatETB(isSettled ? tx.totalRevenue : tx.debtAmount)}
                    </span>
                  </div>
                </div>

                {/* Items Taken */}
                <div className="p-2 rounded-xl bg-stone-50 border border-stone-200/70 text-xs text-stone-700 space-y-1">
                  <span className="font-bold text-[10px] text-stone-500 uppercase tracking-wider block">
                    Items Taken:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {tx.items.map((i, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded bg-white text-stone-800 border border-stone-200 text-[11px]"
                      >
                        <span className="font-bold">{i.productName}</span>
                        <span className="text-stone-500">({i.size}) ×{i.quantity}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Financial Progress Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-stone-500 font-medium">
                    <span>
                      Paid: <strong className="text-emerald-700">{formatETB(tx.paidAmount || 0)}</strong>
                    </span>
                    <span>
                      Original Total: <strong>{formatETB(tx.totalRevenue)}</strong>
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isSettled ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(((tx.paidAmount || 0) / (tx.totalRevenue || 1)) * 100)
                        )}%`
                      }}
                    />
                  </div>
                </div>

                {/* Repayments History Log */}
                {tx.repayments && tx.repayments.length > 0 && (
                  <div className="space-y-1 pt-1 border-t border-stone-200 text-[11px]">
                    <span className="font-bold text-[10px] text-stone-500 uppercase tracking-wider block">
                      Repayments Recorded ({tx.repayments.length}):
                    </span>
                    <div className="space-y-1">
                      {tx.repayments.map((rep, rIdx) => (
                        <div
                          key={rIdx}
                          className="flex items-center justify-between text-stone-600 bg-white/70 px-2 py-0.5 rounded border border-stone-100"
                        >
                          <span className="flex items-center space-x-1">
                            <Clock className="w-3 h-3 text-stone-400" />
                            <span>
                              +{formatETB(rep.amount)} ({rep.method})
                            </span>
                          </span>
                          <span className="text-[10px] text-stone-400">
                            {new Date(rep.timestamp).toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric'
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Action Buttons: Record Repayment & Telegram Reminder */}
                {!isSettled && (
                  <div className="flex items-center space-x-2 pt-1">
                    <button
                      onClick={() => {
                        playTapSound();
                        setRepaymentModal(tx);
                      }}
                      className="flex-1 py-2.5 px-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-md shadow-amber-600/25 active-press transition flex items-center justify-center space-x-1.5 min-h-[44px]"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Record Repay ({formatETB(tx.debtAmount)})</span>
                    </button>

                    <button
                      onClick={() => handleSendTelegramReminder(tx)}
                      className="py-2.5 px-3 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-black text-xs shadow-md shadow-sky-500/25 active-press transition flex items-center justify-center space-x-1 min-h-[44px] shrink-0"
                      title="Send Debt Reminder via Telegram"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>📩 በቴሌግራም አስታውስ</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
