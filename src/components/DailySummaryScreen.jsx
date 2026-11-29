import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  UserCheck,
  CheckCircle,
  Smartphone,
  Building2,
  Banknote,
  Receipt,
  RotateCcw,
  Eye,
  Calendar,
  Sparkles,
  PhoneCall,
  Plus,
  Trash2,
  RefreshCw,
  Download,
  Wallet,
  ArrowDownRight,
  TrendingDown,
  Layers,
  History,
  Lock,
  FileText
} from 'lucide-react';
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_CONFIG,
  EXPENSE_CATEGORIES,
  formatETB
} from '../utils/constants';
import { playTapSound } from '../utils/sound';
import DebtBookView from './DebtBookView';
import AddExpenseModal from './AddExpenseModal';
import DataBackupModal from './DataBackupModal';
import DailyClosingModal from './DailyClosingModal';
import AnalyticsDashboard from './AnalyticsDashboard';

export default function DailySummaryScreen() {
  const { isCashierMode, isOwnerMode } = useTenant();
  const [closingModalOpen, setClosingModalOpen] = useState(false);
  const {
    products,
    transactions,
    expenses,
    deleteExpense,
    setReceiptModal,
    setReturnExchangeModal,
    expenseModalOpen,
    setExpenseModalOpen,
    backupModalOpen,
    setBackupModalOpen,
    summarySubTab,
    setSummarySubTab
  } = useStore();

  const activeSubTab = summarySubTab || 'summary';
  const setActiveSubTab = setSummarySubTab;

  // Non-voided transactions
  const activeTransactions = transactions.filter((t) => !t.isVoided);

  // 1. Gross Sales = Total collected revenue
  const grossSales = activeTransactions.reduce((acc, t) => {
    // For credit transactions, only actual payments collected (downpayment + repayments) count as collected sales
    if (t.paymentMethod === 'credit') {
      return acc + (t.paidAmount !== undefined ? t.paidAmount : t.totalRevenue);
    }
    return acc + t.totalRevenue;
  }, 0);

  // 2. Cost of Goods Sold (COGS)
  const cogs = activeTransactions.reduce((acc, t) => acc + (t.totalCost || 0), 0);

  // 3. Gross Profit = Gross Sales - COGS
  const grossProfit = grossSales - cogs;

  // 4. Total Daily Expenses = Sum of logged expenses
  const totalDailyExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  // 5. Net Pocket Profit = Gross Profit - Total Daily Expenses
  const netPocketProfit = grossProfit - totalDailyExpenses;

  const totalItemsSold = activeTransactions.reduce(
    (acc, t) => acc + t.items.reduce((sum, item) => sum + item.quantity, 0),
    0
  );

  // Payment Channel Breakdown
  const paymentTotals = {
    [PAYMENT_METHODS.CASH]: 0,
    [PAYMENT_METHODS.TELEBIRR]: 0,
    [PAYMENT_METHODS.CBE_BIRR]: 0,
    [PAYMENT_METHODS.CREDIT]: 0
  };

  activeTransactions.forEach((t) => {
    if (t.paymentMethod === PAYMENT_METHODS.CREDIT) {
      paymentTotals[PAYMENT_METHODS.CREDIT] += t.debtAmount !== undefined ? t.debtAmount : (t.isPaid ? 0 : t.totalRevenue);
      // Attribute initial downpayment if paid
      if (t.downpaymentMethod && t.paidAmount) {
        paymentTotals[t.downpaymentMethod] = (paymentTotals[t.downpaymentMethod] || 0) + (t.repayments?.[0]?.amount || 0);
      }
      // Attribute subsequent repayments
      if (t.repayments && t.repayments.length > 1) {
        t.repayments.slice(1).forEach((rep) => {
          paymentTotals[rep.method] = (paymentTotals[rep.method] || 0) + rep.amount;
        });
      }
    } else {
      paymentTotals[t.paymentMethod] = (paymentTotals[t.paymentMethod] || 0) + t.totalRevenue;
    }
  });

  return (
    <div className="pb-28 lg:pb-12 max-w-md lg:max-w-5xl mx-auto px-4 pt-3 space-y-4">
      {/* Top Header & Quick Actions */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-stone-900 tracking-tight">
            Financial Control & ERP
          </h1>
          <p className="text-xs text-stone-500 font-medium">
            Daily profit, expenses & debt book
          </p>
        </div>

        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => {
              playTapSound();
              setClosingModalOpen(true);
            }}
            className="px-2.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-300 text-amber-900 text-xs font-black flex items-center space-x-1 active-press transition min-h-[40px]"
            title="የዕለት ሒሳብ ዝጋ (Close Daily Register & Generate EOD Telegram Audit)"
          >
            <CheckCircle className="w-3.5 h-3.5 text-amber-700" />
            <span className="hidden xs:inline">የዕለት </span><span>ሒሳብ ዝጋ</span>
          </button>

          {!isCashierMode && (
            <>
              <button
                onClick={() => {
                  playTapSound();
                  setBackupModalOpen(true);
                }}
                className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 active-press transition"
                title="Backup / Export Data"
                aria-label="Backup and export"
              >
                <Download className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  playTapSound();
                  setExpenseModalOpen(true);
                }}
                className="px-3 py-2 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white text-xs font-bold flex items-center space-x-1.5 shadow-md shadow-boutique-600/30 active-press transition min-h-[40px]"
              >
                <Plus className="w-4 h-4" />
                <span>+ Add Expense</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Segmented Sub-View Switcher: [Financial Summary] vs [Debt Book ("Idda")] */}
      <div className="flex p-1 bg-stone-200/80 rounded-2xl text-xs font-black">
        <button
          onClick={() => {
            playTapSound();
            setActiveSubTab('summary');
          }}
          className={`flex-1 py-2 rounded-xl transition-all active-press flex items-center justify-center space-x-1.5 ${
            activeSubTab === 'summary'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <BarChart3 className="w-4 h-4 text-boutique-600" />
          <span>Daily Profit & Expenses</span>
        </button>

        <button
          onClick={() => {
            playTapSound();
            setActiveSubTab('debtbook');
          }}
          className={`flex-1 py-2 rounded-xl transition-all active-press flex items-center justify-center space-x-1.5 ${
            activeSubTab === 'debtbook'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>Debt Book ("Idda")</span>
          {paymentTotals[PAYMENT_METHODS.CREDIT] > 0 && (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-soft-pulse ml-0.5" />
          )}
        </button>
      </div>

      {/* Render Sub-View */}
      {activeSubTab === 'debtbook' ? (
        <DebtBookView />
      ) : (
        <div className="space-y-4">
          {/* EOD Closing & 1-Page PDF Balance Sheet Action Strip */}
          <div className="p-3.5 bg-gradient-to-r from-stone-900 to-stone-850 text-white rounded-3xl border border-stone-800 shadow-2xs flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-boutique-600 flex items-center justify-center font-bold text-white shrink-0 shadow-xs">
                <FileText className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="font-extrabold text-xs text-white truncate">
                  የዕለት ሒሳብ ዝጋ (Daily Register Closing)
                </h3>
                <p className="text-[11px] text-stone-400 truncate">
                  Telegram audit push & 1-page printable PDF sheet
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                playTapSound();
                setClosingModalOpen(true);
              }}
              className="py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs shadow-xs active-press transition flex items-center space-x-1 shrink-0 ml-2"
            >
              <span>ሒሳብ ዝጋ (EOD)</span>
            </button>
          </div>

          {/* Executive Data-Analyst BI & Profit Dashboard (Owner Mode Only - 100% Local IndexedDB) */}
          {!isCashierMode && (
            <AnalyticsDashboard
              transactions={transactions}
              products={products}
              expenses={expenses}
            />
          )}

          {/* Main Financial KPI Card: NET POCKET PROFIT FORMULA */}
          <div className="bg-gradient-to-br from-boutique-700 via-boutique-800 to-stone-900 rounded-3xl p-4 text-white shadow-soft space-y-3.5">
            <div className="flex items-center justify-between text-xs text-boutique-200 font-semibold">
              <span className="flex items-center space-x-1.5">
                <Wallet className="w-4 h-4 text-amber-300" />
                <span>Today's Net Profit Dashboard</span>
              </span>
              <span className="bg-white/10 px-2 py-0.5 rounded-full text-white font-bold text-[11px]">
                {activeTransactions.length} Sales • {totalItemsSold} Units
              </span>
            </div>

            {/* NET POCKET PROFIT HERO BANNER */}
            {isCashierMode ? (
              <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
                <span className="text-[10px] text-boutique-200 font-extrabold uppercase tracking-wider block flex items-center space-x-1">
                  <Lock className="w-3 h-3 text-amber-300" />
                  <span>Gross Sales Collected (Cashier Counter)</span>
                </span>
                <div className="flex items-baseline space-x-2 mt-0.5">
                  <span className="text-2xl font-black text-white">
                    {formatETB(grossSales)}
                  </span>
                  <span className="text-xs text-boutique-200 font-bold">
                    collected sales
                  </span>
                </div>
                <div className="mt-2 text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/20 px-2.5 py-1 rounded-xl">
                  🔒 የተጣራ ትርፍ ማየት የሚችለው ባለቤቱ ብቻ ነው (Net profit metrics restricted to Owner mode).
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
                <span className="text-[10px] text-boutique-200 font-extrabold uppercase tracking-wider block">
                  ⭐ Net Pocket Profit (After Expenses)
                </span>
                <div className="flex items-baseline space-x-2 mt-0.5">
                  <span
                    className={`text-2xl font-black ${
                      netPocketProfit >= 0 ? 'text-amber-300' : 'text-red-300'
                    }`}
                  >
                    {formatETB(netPocketProfit)}
                  </span>
                  <span className="text-xs text-boutique-200 font-bold">
                    take-home profit
                  </span>
                </div>
              </div>
            )}

            {/* Financial Formula Breakdown Grid */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-boutique-200 font-bold uppercase tracking-wider block">
                  Gross Sales
                </span>
                <span className="text-sm font-black text-white mt-0.5 block">
                  {formatETB(grossSales)}
                </span>
              </div>

              <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-boutique-200 font-bold uppercase tracking-wider block">
                  Cost of Goods (COGS)
                </span>
                <span className="text-sm font-black text-stone-300 mt-0.5 block">
                  {isCashierMode ? '🔒 Hidden' : formatETB(cogs)}
                </span>
              </div>

              <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-boutique-200 font-bold uppercase tracking-wider block">
                  Gross Profit
                </span>
                <span className="text-sm font-black text-emerald-400 mt-0.5 block">
                  {isCashierMode ? '🔒 Hidden' : `+${formatETB(grossProfit)}`}
                </span>
              </div>

              <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-boutique-200 font-bold uppercase tracking-wider block">
                  Daily Expenses
                </span>
                <span className="text-sm font-black text-rose-300 mt-0.5 block">
                  -{formatETB(totalDailyExpenses)}
                </span>
              </div>
            </div>
          </div>

          {/* 4 Payment Channel Breakdowns */}
          <section className="space-y-2">
            <h2 className="text-xs font-extrabold text-stone-700 uppercase tracking-wider">
              Payment Inflow Breakdown
            </h2>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 bg-white rounded-2xl border border-stone-200 shadow-2xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-800 flex items-center space-x-1">
                    <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Cash Birr</span>
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                </div>
                <p className="text-base font-black text-stone-900">
                  {formatETB(paymentTotals[PAYMENT_METHODS.CASH])}
                </p>
              </div>

              <div className="p-3 bg-white rounded-2xl border border-stone-200 shadow-2xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-800 flex items-center space-x-1">
                    <Smartphone className="w-3.5 h-3.5 text-sky-600" />
                    <span>Telebirr</span>
                  </span>
                  <span className="w-2 h-2 rounded-full bg-sky-500" />
                </div>
                <p className="text-base font-black text-stone-900">
                  {formatETB(paymentTotals[PAYMENT_METHODS.TELEBIRR])}
                </p>
              </div>

              <div className="p-3 bg-white rounded-2xl border border-stone-200 shadow-2xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-purple-800 flex items-center space-x-1">
                    <Building2 className="w-3.5 h-3.5 text-purple-600" />
                    <span>CBE Birr</span>
                  </span>
                  <span className="w-2 h-2 rounded-full bg-purple-500" />
                </div>
                <p className="text-base font-black text-stone-900">
                  {formatETB(paymentTotals[PAYMENT_METHODS.CBE_BIRR])}
                </p>
              </div>

              <div className="p-3 bg-white rounded-2xl border border-amber-200 bg-amber-50/50 shadow-2xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-900 flex items-center space-x-1">
                    <UserCheck className="w-3.5 h-3.5 text-amber-700" />
                    <span>Active Debt (Idda)</span>
                  </span>
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-soft-pulse" />
                </div>
                <p className="text-base font-black text-amber-900">
                  {formatETB(paymentTotals[PAYMENT_METHODS.CREDIT])}
                </p>
              </div>
            </div>
          </section>

          {/* Daily Expenses Section */}
          <section className="bg-white rounded-3xl p-4 border border-stone-200 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold">
                  <TrendingDown className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-xs font-black text-stone-900 uppercase tracking-wider">
                    Store Expenses Today ({expenses.length})
                  </h2>
                  <p className="text-[11px] text-stone-500">Hamali, plastic festal, coffee & rent</p>
                </div>
              </div>
              <span className="text-xs font-black text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-lg border border-rose-200">
                Total: -{formatETB(totalDailyExpenses)}
              </span>
            </div>

            {expenses.length === 0 ? (
              <p className="text-center py-3 text-xs text-stone-400 font-medium">
                No store expenses logged today yet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {expenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="p-2.5 rounded-2xl bg-stone-50 border border-stone-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-extrabold text-stone-900">{exp.note}</p>
                      <p className="text-[11px] text-stone-500">
                        Paid via {exp.paymentMethod} •{' '}
                        {new Date(exp.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="font-black text-rose-700">
                        -{formatETB(exp.amount)}
                      </span>
                      {!isCashierMode && (
                        <button
                          onClick={() => deleteExpense(exp.id)}
                          className="text-stone-400 hover:text-red-600 p-1 active-press"
                          aria-label="Delete expense"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Transaction Sales History with Returns & Exchanges */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold text-stone-700 uppercase tracking-wider">
                Sales Ledger & Returns ({transactions.length})
              </h2>
            </div>

            <div className="space-y-2">
              {transactions.map((tx) => {
                const config = PAYMENT_METHOD_CONFIG[tx.paymentMethod] || {
                  label: tx.paymentMethod,
                  badgeClass: 'bg-stone-100 text-stone-700'
                };

                return (
                  <div
                    key={tx.id}
                    className={`p-3 bg-white rounded-2xl border transition ${
                      tx.isVoided
                        ? 'border-stone-200 opacity-60 bg-stone-50'
                        : 'border-stone-200 shadow-2xs'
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
                        {!isCashierMode && !tx.isVoided && (
                          <p className="text-[10px] font-bold text-emerald-600">
                            +{formatETB(tx.totalProfit)} profit
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Items summary */}
                    <p className="text-[11px] text-stone-500 mt-1 truncate">
                      {tx.items
                        .map((i) => `${i.productName} (${i.size}) ×${i.quantity}`)
                        .join(' • ')}
                    </p>

                    {/* Phase 2: Card Actions with Return / Exchange */}
                    {!tx.isVoided && (
                      <div className="flex items-center justify-end space-x-2 pt-2 mt-2 border-t border-stone-100 text-xs font-bold">
                        <button
                          onClick={() => {
                            playTapSound();
                            setReturnExchangeModal(tx);
                          }}
                          className="text-boutique-700 hover:text-boutique-900 bg-boutique-50 px-2 py-1 rounded-lg flex items-center space-x-1 active-press"
                        >
                          <RefreshCw className="w-3 h-3 text-boutique-600" />
                          <span>Return / Exchange</span>
                        </button>

                        <button
                          onClick={() => {
                            playTapSound();
                            setReceiptModal(tx);
                          }}
                          className="text-stone-600 hover:text-stone-800 flex items-center space-x-1 px-2 py-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Receipt</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Add Expense Modal */}
      <AddExpenseModal
        isOpen={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
      />

      {/* Data Backup Modal */}
      <DataBackupModal
        isOpen={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
      />

      {/* Daily Closing & EOD Audit Modal */}
      <DailyClosingModal
        isOpen={closingModalOpen}
        onClose={() => setClosingModalOpen(false)}
      />
    </div>
  );
}
