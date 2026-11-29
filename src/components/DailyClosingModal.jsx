import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import {
  X,
  Send,
  Download,
  Printer,
  Copy,
  Check,
  Calendar,
  Clock,
  Wallet,
  TrendingDown,
  Building2,
  Banknote,
  Smartphone,
  UserCheck,
  FileText,
  AlertTriangle,
  Sparkles,
  ShieldCheck
} from 'lucide-react';
import { PAYMENT_METHODS, formatETB } from '../utils/constants';
import { playTapSound, playSuccessChime } from '../utils/sound';
import { generateDailyBalanceSheetPDF } from '../utils/pdfReportGenerator';

export default function DailyClosingModal({ isOpen, onClose }) {
  const { currentTenant } = useTenant();
  const { transactions, expenses } = useStore();
  const [copiedText, setCopiedText] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  if (!isOpen) return null;

  const shopName = currentTenant?.shopName || 'Boutique Store';
  const ownerName = currentTenant?.ownerName || '';
  const now = new Date();
  const currentDate = now.toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
  const currentTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // 1. Filter today's active non-voided transactions
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const activeTransactions = transactions.filter((t) => !t.isVoided);
  const todayTransactions = activeTransactions.filter((t) => {
    const tTime = new Date(t.timestamp).getTime();
    return tTime >= todayStart;
  });

  // Today's expenses
  const todayExpenses = expenses.filter((e) => {
    const eTime = new Date(e.timestamp).getTime();
    return eTime >= todayStart;
  });

  // 2. Compute Sales & Payment Channels
  let grossSales = 0;
  let cashSales = 0;
  let telebirrSales = 0;
  let cbeSales = 0;
  let newDebt = 0;
  let recoveredDebt = 0;
  let cogs = 0;

  let cashCount = 0;
  let telebirrCount = 0;
  let cbeCount = 0;
  let creditCount = 0;
  let recoveredCount = 0;

  todayTransactions.forEach((t) => {
    cogs += t.totalCost || 0;
    if (t.paymentMethod === PAYMENT_METHODS.CREDIT) {
      creditCount++;
      const unpaid = t.debtAmount !== undefined ? t.debtAmount : (t.isPaid ? 0 : t.totalRevenue);
      newDebt += unpaid;
      grossSales += t.totalRevenue;

      // Downpayment channel attribution
      if (t.downpaymentMethod && t.paidAmount) {
        if (t.downpaymentMethod === PAYMENT_METHODS.CASH) {
          cashSales += t.paidAmount;
          cashCount++;
        } else if (t.downpaymentMethod === PAYMENT_METHODS.TELEBIRR) {
          telebirrSales += t.paidAmount;
          telebirrCount++;
        } else if (t.downpaymentMethod === PAYMENT_METHODS.CBE_BIRR) {
          cbeSales += t.paidAmount;
          cbeCount++;
        }
      }

      // Repayments made today
      if (t.repayments && t.repayments.length > 0) {
        t.repayments.forEach((rep) => {
          const repTime = new Date(rep.timestamp).getTime();
          if (repTime >= todayStart) {
            recoveredDebt += rep.amount;
            recoveredCount++;
            if (rep.method === PAYMENT_METHODS.CASH) cashSales += rep.amount;
            else if (rep.method === PAYMENT_METHODS.TELEBIRR) telebirrSales += rep.amount;
            else if (rep.method === PAYMENT_METHODS.CBE_BIRR) cbeSales += rep.amount;
          }
        });
      }
    } else {
      grossSales += t.totalRevenue;
      if (t.paymentMethod === PAYMENT_METHODS.CASH) {
        cashSales += t.totalRevenue;
        cashCount++;
      } else if (t.paymentMethod === PAYMENT_METHODS.TELEBIRR) {
        telebirrSales += t.totalRevenue;
        telebirrCount++;
      } else if (t.paymentMethod === PAYMENT_METHODS.CBE_BIRR) {
        cbeSales += t.totalRevenue;
        cbeCount++;
      }
    }
  });

  // Also check repayments made today on earlier credit sales
  activeTransactions.forEach((t) => {
    const isEarlierSale = new Date(t.timestamp).getTime() < todayStart;
    if (isEarlierSale && t.paymentMethod === PAYMENT_METHODS.CREDIT && t.repayments) {
      t.repayments.forEach((rep) => {
        const repTime = new Date(rep.timestamp).getTime();
        if (repTime >= todayStart) {
          recoveredDebt += rep.amount;
          recoveredCount++;
          if (rep.method === PAYMENT_METHODS.CASH) cashSales += rep.amount;
          else if (rep.method === PAYMENT_METHODS.TELEBIRR) telebirrSales += rep.amount;
          else if (rep.method === PAYMENT_METHODS.CBE_BIRR) cbeSales += rep.amount;
        }
      });
    }
  });

  const totalExpenses = todayExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const cashExpenses = todayExpenses
    .filter((e) => (e.paymentMethod || '').toLowerCase() === 'cash')
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  // Expected Cash in Drawer = Cash collected - Cash expenses
  const expectedCashInDrawer = Math.max(0, cashSales - cashExpenses);

  // Net Pocket Profit = Gross Sales - COGS - Total Expenses
  const grossProfit = grossSales - cogs;
  const netProfit = grossProfit - totalExpenses;

  // Percentage shares
  const safeTotal = grossSales || 1;
  const cashShare = Math.round((cashSales / safeTotal) * 100);
  const telebirrShare = Math.round((telebirrSales / safeTotal) * 100);
  const cbeShare = Math.round((cbeSales / safeTotal) * 100);
  const creditShare = Math.round((newDebt / safeTotal) * 100);

  // Format Telegram Closing String as requested
  const buildTelegramClosingText = () => {
    return (
`📊 *የዕለት ሒሳብ ማጠቃለያ (EOD CLOSING)*
🏪 ሱቅ: ${shopName}
📅 ቀን: ${currentDate} | ⏰ ሰዓት: ${currentTime}
------------------------------------
💰 ጠቅላላ ሽያጭ: ${grossSales.toLocaleString()} ETB
• በካሽ: ${cashSales.toLocaleString()} ETB
• በቴሌብር: ${telebirrSales.toLocaleString()} ETB
• በCBE ብር: ${cbeSales.toLocaleString()} ETB
------------------------------------
⚠️ የተሰጠ አዲስ ብድር: ${newDebt.toLocaleString()} ETB
💵 የተመለሰ የቀድሞ ዕዳ: ${recoveredDebt.toLocaleString()} ETB
📉 የወጡ ወጪዎች: -${totalExpenses.toLocaleString()} ETB
------------------------------------
🌟 *የተጣራ ትርፍ (Net Profit):* ${netProfit.toLocaleString()} ETB
💼 *በካሽ መገኘት ያለበት:* ${expectedCashInDrawer.toLocaleString()} ETB`
    );
  };

  const handleSendTelegram = () => {
    playTapSound();
    const text = buildTelegramClosingText();
    const url = `https://t.me/share/url?url=&text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopyText = () => {
    playSuccessChime();
    const text = buildTelegramClosingText();
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2500);
  };

  const handleDownloadPdf = () => {
    playTapSound();
    setIsExportingPdf(true);
    try {
      // Gather debt logs for PDF
      const debtLogs = [];
      todayTransactions
        .filter((t) => t.paymentMethod === PAYMENT_METHODS.CREDIT)
        .forEach((t) => {
          debtLogs.push({
            customerName: t.customerName || 'Customer',
            customerPhone: t.customerPhone || '-',
            isRepayment: false,
            amount: t.debtAmount !== undefined ? t.debtAmount : t.totalRevenue,
            remainingBalance: t.debtAmount !== undefined ? t.debtAmount : t.totalRevenue
          });
        });

      generateDailyBalanceSheetPDF({
        tenant: currentTenant,
        date: now.toISOString().split('T')[0],
        metrics: {
          totalSales: grossSales,
          cashSales,
          telebirrSales,
          cbeSales,
          creditSales: newDebt,
          newDebt,
          recoveredDebt,
          totalExpenses,
          netProfit,
          expectedCashInDrawer,
          cashCount,
          telebirrCount,
          cbeCount,
          creditCount,
          recoveredCount,
          cashShare,
          telebirrShare,
          cbeShare,
          creditShare
        },
        transactions: todayTransactions,
        expenses: todayExpenses,
        debts: debtLogs
      });
      playSuccessChime();
    } catch (err) {
      console.error('PDF export error', err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[94vh] border border-stone-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-900 text-white">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-boutique-600 text-white flex items-center justify-center font-bold shadow-xs">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-black text-white text-sm tracking-tight flex items-center space-x-1.5">
                <span>የዕለት ሒሳብ ማጠቃለያ</span>
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-boutique-800 text-amber-300">
                  EOD Closing
                </span>
              </h2>
              <p className="text-[11px] text-stone-400">
                {currentDate} • {currentTime}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center active-press transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Main Net Profit & Cash in Drawer Highlight Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-700 text-white shadow-soft space-y-1">
              <span className="text-[10px] text-emerald-200 font-extrabold uppercase tracking-wider block">
                🌟 የተጣራ ትርፍ (Net Profit)
              </span>
              <p className="text-xl font-black tracking-tight">
                {formatETB(netProfit)}
              </p>
              <span className="text-[10px] text-emerald-100 font-medium block">
                After expenses & stock cost
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-boutique-700 to-stone-900 text-white shadow-soft space-y-1">
              <span className="text-[10px] text-amber-300 font-extrabold uppercase tracking-wider block flex items-center space-x-1">
                <Wallet className="w-3.5 h-3.5 text-amber-300" />
                <span>በካሽ መገኘት ያለበት</span>
              </span>
              <p className="text-xl font-black text-amber-300 tracking-tight">
                {formatETB(expectedCashInDrawer)}
              </p>
              <span className="text-[10px] text-stone-300 font-medium block">
                Expected physical Birr in drawer
              </span>
            </div>
          </div>

          {/* Breakdown List */}
          <div className="bg-stone-50 rounded-2xl border border-stone-200 p-3.5 space-y-2.5 text-xs">
            {/* Gross Sales */}
            <div className="flex items-center justify-between pb-2 border-b border-stone-200">
              <span className="font-extrabold text-stone-900 text-xs">💰 ጠቅላላ ሽያጭ (Gross Sales):</span>
              <span className="font-black text-stone-900 text-sm">{formatETB(grossSales)}</span>
            </div>

            {/* Channels breakdown */}
            <div className="space-y-1.5 pl-2 text-stone-600">
              <div className="flex items-center justify-between">
                <span className="flex items-center space-x-1.5">
                  <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                  <span>በካሽ (Cash Sales):</span>
                </span>
                <span className="font-bold text-stone-800">{formatETB(cashSales)} ({cashShare}%)</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center space-x-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-sky-600" />
                  <span>በቴሌብር (Telebirr):</span>
                </span>
                <span className="font-bold text-stone-800">{formatETB(telebirrSales)} ({telebirrShare}%)</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center space-x-1.5">
                  <Building2 className="w-3.5 h-3.5 text-purple-600" />
                  <span>በCBE ብር (CBE Mobile):</span>
                </span>
                <span className="font-bold text-stone-800">{formatETB(cbeSales)} ({cbeShare}%)</span>
              </div>
            </div>

            {/* Debts & Expenses Section */}
            <div className="pt-2 border-t border-stone-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center space-x-1.5 text-amber-900 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>የተሰጠ አዲስ ብድር (New Debt):</span>
                </span>
                <span className="font-black text-amber-950">{formatETB(newDebt)}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center space-x-1.5 text-emerald-800 font-bold">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>የተመለሰ የቀድሞ ዕዳ (Recovered Debt):</span>
                </span>
                <span className="font-black text-emerald-700">+{formatETB(recoveredDebt)}</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center space-x-1.5 text-rose-800 font-bold">
                  <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
                  <span>የወጡ ወጪዎች (Expenses):</span>
                </span>
                <span className="font-black text-rose-700">-{formatETB(totalExpenses)}</span>
              </div>
            </div>
          </div>

          {/* Action Dispatch Buttons */}
          <div className="space-y-2 pt-1">
            {/* 1. Send Daily Report to Telegram */}
            <button
              type="button"
              onClick={handleSendTelegram}
              className="w-full py-3.5 px-4 rounded-2xl bg-sky-500 hover:bg-sky-600 active:bg-sky-700 text-white font-black text-xs shadow-md shadow-sky-500/25 flex items-center justify-center space-x-2 active-press transition min-h-[48px]"
            >
              <Send className="w-4 h-4" />
              <span>✈️ የዕለቱን ሒሳብ በቴሌግራም ላክ (Send Daily Report to Telegram)</span>
            </button>

            {/* 2. Download Daily Sheet PDF + Copy Text */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isExportingPdf}
                className="py-3 px-3 rounded-2xl bg-stone-900 hover:bg-black text-white font-bold text-xs shadow-xs flex items-center justify-center space-x-1.5 active-press transition min-h-[46px]"
              >
                <Download className="w-4 h-4 text-amber-400" />
                <span>{isExportingPdf ? 'Exporting PDF...' : '📄 አውርድ (Daily PDF)'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="py-3 px-3 rounded-2xl bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-800 font-bold text-xs flex items-center justify-center space-x-1.5 active-press transition min-h-[46px]"
              >
                {copiedText ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>ተቀድቷል!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-stone-500" />
                    <span>ቅዳ (Copy Text)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
