import React, { useState, useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  DollarSign,
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  Home,
  UserCheck,
  Clock,
  SlidersHorizontal,
  PackageCheck,
  RotateCcw,
  RefreshCw,
  Plus,
  Settings,
  Sparkles,
  Layers,
  FileSpreadsheet,
  Receipt
} from 'lucide-react';
import { formatETB, PAYMENT_METHOD_CONFIG } from '../utils/constants';
import { compilePeriodActivities, downloadPeriodCsv } from '../utils/exportCsv';
import { playTapSound, playSuccessChime } from '../utils/sound';

export default function CalendarHistoryScreen() {
  const {
    transactions,
    expenses,
    inventoryAdjustments,
    products,
    rentSettings,
    setRentSettingsModalOpen,
    setReceiptModal,
    showToast
  } = useStore();

  // Selected date state (defaults to today)
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), today.getDate());
  });

  // Current calendar viewing month
  const [viewDate, setViewDate] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  // Custom range export modal state
  const [showCustomRangeModal, setShowCustomRangeModal] = useState(false);
  const [customStart, setCustomStart] = useState(new Date().toISOString().split('T')[0]);
  const [customEnd, setCustomEnd] = useState(new Date().toISOString().split('T')[0]);

  // Calendar matrix calculation
  const calendarDays = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
    // Adjust so week starts on Monday (0 is Monday, 6 is Sunday)
    const startOffset = (firstDayIndex + 6) % 7;

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days = [];

    // Prev month padding
    for (let i = startOffset - 1; i >= 0; i--) {
      days.push({
        date: new Date(year, month - 1, daysInPrevMonth - i),
        isCurrentMonth: false
      });
    }

    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
      days.push({
        date: new Date(year, month, i),
        isCurrentMonth: true
      });
    }

    // Next month padding to fill grid
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      days.push({
        date: new Date(year, month + 1, i),
        isCurrentMonth: false
      });
    }

    return days;
  }, [viewDate]);

  // Map of date strings -> activity indicators (sales count, expense count, debt count)
  const activityMap = useMemo(() => {
    const map = {};

    const addIndicator = (timestamp, type) => {
      const d = new Date(timestamp);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (!map[key]) {
        map[key] = { sales: 0, expenses: 0, debts: 0, totalRevenue: 0 };
      }
      if (type === 'sale') map[key].sales += 1;
      if (type === 'expense') map[key].expenses += 1;
      if (type === 'debt') map[key].debts += 1;
    };

    transactions.forEach((tx) => {
      if (!tx.isVoided) {
        addIndicator(tx.timestamp, 'sale');
        if (tx.paymentMethod === 'credit' && tx.debtAmount > 0) {
          addIndicator(tx.timestamp, 'debt');
        }
      }
      if (tx.repayments) {
        tx.repayments.forEach((r) => addIndicator(r.timestamp, 'debt'));
      }
    });

    expenses.forEach((e) => addIndicator(e.timestamp, 'expense'));
    inventoryAdjustments.forEach((a) => addIndicator(a.timestamp, 'sale'));

    return map;
  }, [transactions, expenses, inventoryAdjustments]);

  // Selected date's chronological events
  const selectedDayDiary = useMemo(() => {
    const targetY = selectedDate.getFullYear();
    const targetM = selectedDate.getMonth();
    const targetD = selectedDate.getDate();

    const isSameDay = (ts) => {
      const d = new Date(ts);
      return d.getFullYear() === targetY && d.getMonth() === targetM && d.getDate() === targetD;
    };

    const events = [];

    // 1. Sales transactions
    transactions.forEach((tx) => {
      if (isSameDay(tx.timestamp)) {
        events.push({
          type: 'sale',
          timestamp: tx.timestamp,
          data: tx
        });
      }

      // Repayments made on this day
      if (tx.repayments) {
        tx.repayments.forEach((rep) => {
          if (isSameDay(rep.timestamp)) {
            events.push({
              type: 'repayment',
              timestamp: rep.timestamp,
              data: { ...rep, receiptNumber: tx.receiptNumber, customerName: tx.customerName }
            });
          }
        });
      }
    });

    // 2. Expenses
    expenses.forEach((exp) => {
      if (isSameDay(exp.timestamp)) {
        events.push({
          type: 'expense',
          timestamp: exp.timestamp,
          data: exp
        });
      }
    });

    // 3. Stock Corrections
    inventoryAdjustments.forEach((adj) => {
      if (isSameDay(adj.timestamp)) {
        events.push({
          type: 'adjustment',
          timestamp: adj.timestamp,
          data: adj
        });
      }
    });

    // Sort chronologically descending (newest first)
    events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return events;
  }, [selectedDate, transactions, expenses, inventoryAdjustments]);

  // Financial summary for selected date
  const daySummary = useMemo(() => {
    let salesTotal = 0;
    let expenseTotal = 0;
    let profitTotal = 0;

    selectedDayDiary.forEach((evt) => {
      if (evt.type === 'sale' && !evt.data.isVoided) {
        salesTotal += evt.data.totalRevenue || 0;
        profitTotal += evt.data.totalProfit || 0;
      }
      if (evt.type === 'repayment') {
        salesTotal += evt.data.amount || 0;
        profitTotal += evt.data.amount || 0;
      }
      if (evt.type === 'expense') {
        expenseTotal += evt.data.amount || 0;
      }
    });

    const netPocketProfit = profitTotal - expenseTotal;

    return {
      salesTotal,
      expenseTotal,
      profitTotal,
      netPocketProfit
    };
  }, [selectedDayDiary]);

  // Export actions
  const handleExportSelectedDay = () => {
    playTapSound();
    const dateStr = selectedDate.toISOString().split('T')[0];
    const records = compilePeriodActivities(selectedDate, selectedDate, {
      transactions,
      expenses,
      inventoryAdjustments,
      products
    });

    downloadPeriodCsv(records, `boutique_day_report_${dateStr}.csv`);
    showToast(`Exported ${records.length} records for ${selectedDate.toLocaleDateString()} to CSV!`, 'success');
  };

  const handleExportThisWeek = () => {
    playTapSound();
    const now = new Date();
    const dayOfWeek = (now.getDay() + 6) % 7; // 0 is Monday
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek);
    const endOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (6 - dayOfWeek));

    const records = compilePeriodActivities(startOfWeek, endOfWeek, {
      transactions,
      expenses,
      inventoryAdjustments,
      products
    });

    downloadPeriodCsv(records, `boutique_week_report_${startOfWeek.toISOString().split('T')[0]}.csv`);
    showToast(`Exported ${records.length} records for This Week to CSV!`, 'success');
  };

  const handleExportThisMonth = () => {
    playTapSound();
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const startOfMonth = new Date(year, month, 1);
    const endOfMonth = new Date(year, month + 1, 0);

    const records = compilePeriodActivities(startOfMonth, endOfMonth, {
      transactions,
      expenses,
      inventoryAdjustments,
      products
    });

    const monthName = viewDate.toLocaleString('en-US', { month: 'short', year: 'numeric' }).replace(' ', '_');
    downloadPeriodCsv(records, `boutique_month_report_${monthName}.csv`);
    showToast(`Exported ${records.length} records for ${viewDate.toLocaleString('en-US', { month: 'long' })} to CSV!`, 'success');
  };

  const handleExportCustomRange = (e) => {
    e.preventDefault();
    playTapSound();
    const start = new Date(customStart);
    const end = new Date(customEnd);

    const records = compilePeriodActivities(start, end, {
      transactions,
      expenses,
      inventoryAdjustments,
      products
    });

    downloadPeriodCsv(records, `boutique_report_${customStart}_to_${customEnd}.csv`);
    showToast(`Exported ${records.length} records to CSV!`, 'success');
    setShowCustomRangeModal(false);
  };

  const nextMonth = () => {
    playTapSound();
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    playTapSound();
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };

  const goToToday = () => {
    playTapSound();
    const today = new Date();
    setSelectedDate(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
    setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
  };

  const isToday = (d) => {
    const today = new Date();
    return d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
  };

  const isSelected = (d) => {
    return d.getDate() === selectedDate.getDate() && d.getMonth() === selectedDate.getMonth() && d.getFullYear() === selectedDate.getFullYear();
  };

  const isRentDueDate = (d) => {
    return d.getDate() === (rentSettings?.rentDueDay || 25);
  };

  return (
    <div className="pb-28 lg:pb-12 max-w-md lg:max-w-5xl mx-auto px-4 pt-3 space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-stone-900 tracking-tight">
            Calendar & Activity Diary
          </h1>
          <p className="text-xs text-stone-500 font-medium">
            Daily logs, rent due alert & time-period CSV
          </p>
        </div>

        {/* Rent Setting Shortcut Button */}
        <button
          onClick={() => {
            playTapSound();
            setRentSettingsModalOpen(true);
          }}
          className="p-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 flex items-center space-x-1 active-press transition"
          title="Configure Shop Rent Due Reminder"
        >
          <Home className="w-4 h-4 text-amber-700" />
          <span className="text-[11px] font-bold">Rent Settings</span>
        </button>
      </div>

      {/* Period-Based CSV Export Panel */}
      <div className="p-3.5 bg-white rounded-3xl border border-stone-200 shadow-2xs space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-stone-700">
          <span className="flex items-center space-x-1.5">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Period-Based CSV Exports:</span>
          </span>
          <span className="text-[10px] text-stone-400 font-normal">Excel / Google Sheets</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            onClick={handleExportSelectedDay}
            className="py-2.5 px-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold border border-stone-200 active-press transition flex items-center justify-center space-x-1.5 min-h-[44px]"
          >
            <Download className="w-3.5 h-3.5 text-stone-600" />
            <span className="truncate">Selected Day ({selectedDate.toLocaleDateString([], { month: 'short', day: 'numeric' })})</span>
          </button>

          <button
            onClick={handleExportThisWeek}
            className="py-2.5 px-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold border border-stone-200 active-press transition flex items-center justify-center space-x-1.5 min-h-[44px]"
          >
            <Download className="w-3.5 h-3.5 text-stone-600" />
            <span>This Week (7d)</span>
          </button>

          <button
            onClick={handleExportThisMonth}
            className="py-2.5 px-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold border border-stone-200 active-press transition flex items-center justify-center space-x-1.5 min-h-[44px]"
          >
            <Download className="w-3.5 h-3.5 text-stone-600" />
            <span>This Month</span>
          </button>

          <button
            onClick={() => {
              playTapSound();
              setShowCustomRangeModal(true);
            }}
            className="py-2.5 px-2 rounded-xl bg-boutique-50 hover:bg-boutique-100 text-boutique-900 font-bold border border-boutique-200 active-press transition flex items-center justify-center space-x-1.5 min-h-[44px]"
          >
            <CalendarIcon className="w-3.5 h-3.5 text-boutique-600" />
            <span>Custom Range</span>
          </button>
        </div>
      </div>

      {/* Interactive Month Calendar Section */}
      <div className="bg-white rounded-3xl p-4 border border-stone-200 shadow-soft space-y-3">
        {/* Month Navigation Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <h2 className="font-black text-stone-900 text-sm">
              {viewDate.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <button
              onClick={goToToday}
              className="text-[10px] font-black px-2 py-0.5 rounded-full bg-boutique-100 text-boutique-700 hover:bg-boutique-200 active-press"
            >
              Today
            </button>
          </div>

          <div className="flex items-center space-x-1">
            <button
              onClick={prevMonth}
              className="w-8 h-8 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center active-press"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={nextMonth}
              className="w-8 h-8 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center justify-center active-press"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Days of Week Row */}
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-stone-400 py-1">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
            <div key={day}>{day}</div>
          ))}
        </div>

        {/* Month Calendar Matrix */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {calendarDays.map((cell, idx) => {
            const dateObj = cell.date;
            const key = `${dateObj.getFullYear()}-${dateObj.getMonth()}-${dateObj.getDate()}`;
            const activity = activityMap[key];
            const sel = isSelected(dateObj);
            const today = isToday(dateObj);
            const rentDay = isRentDueDate(dateObj) && cell.isCurrentMonth;

            return (
              <button
                type="button"
                key={idx}
                onClick={() => {
                  playTapSound();
                  setSelectedDate(new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
                }}
                className={`relative flex flex-col items-center justify-between p-1 rounded-2xl min-h-[50px] transition-all active-press ${
                  sel
                    ? 'bg-boutique-600 text-white font-black shadow-md shadow-boutique-600/30'
                    : today
                    ? 'bg-boutique-50 text-boutique-900 border-2 border-boutique-400 font-extrabold'
                    : cell.isCurrentMonth
                    ? 'bg-stone-50 hover:bg-stone-100 text-stone-800'
                    : 'bg-stone-50/40 text-stone-300'
                }`}
              >
                <span className="text-xs">{dateObj.getDate()}</span>

                {/* Rent Due Indicator on specific monthly day */}
                {rentDay && (
                  <span
                    className={`text-[8px] font-black px-1 rounded-md uppercase tracking-tighter leading-tight ${
                      sel
                        ? 'bg-amber-300 text-stone-900'
                        : 'bg-red-600 text-white shadow-2xs'
                    }`}
                    title={`Rent Due: ${formatETB(rentSettings.rentAmount || 15000)}`}
                  >
                    🏠Rent
                  </span>
                )}

                {/* Activity Dots: Green for sales, Red for expenses, Amber for debt */}
                <div className="flex items-center justify-center space-x-0.5 mt-0.5">
                  {activity?.sales > 0 && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        sel ? 'bg-amber-300' : 'bg-emerald-500'
                      }`}
                    />
                  )}
                  {activity?.expenses > 0 && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        sel ? 'bg-white' : 'bg-rose-500'
                      }`}
                    />
                  )}
                  {activity?.debts > 0 && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        sel ? 'bg-amber-200' : 'bg-amber-500'
                      }`}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Calendar Legend */}
        <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-[10px] text-stone-500 font-semibold flex-wrap gap-y-1">
          <div className="flex items-center space-x-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Sales</span>
          </div>
          <div className="flex items-center space-x-1">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <span>Expenses</span>
          </div>
          <div className="flex items-center space-x-1">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span>Customer Debt</span>
          </div>
          <div className="flex items-center space-x-1">
            <span className="text-[10px] font-bold text-red-600 bg-red-100 px-1 rounded">🏠Rent</span>
            <span>Monthly Rent</span>
          </div>
        </div>
      </div>

      {/* Day Diary for the Selected Date */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-stone-900 tracking-tight flex items-center space-x-1.5">
              <CalendarIcon className="w-4 h-4 text-boutique-600" />
              <span>
                Day Diary: {selectedDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </h2>
            <p className="text-[11px] text-stone-500">
              {selectedDayDiary.length} chronological actions logged
            </p>
          </div>

          {/* Export Day Button */}
          <button
            onClick={handleExportSelectedDay}
            className="text-[11px] font-bold text-boutique-700 bg-boutique-50 hover:bg-boutique-100 border border-boutique-200 px-2.5 py-1 rounded-xl flex items-center space-x-1 active-press"
          >
            <Download className="w-3 h-3 text-boutique-600" />
            <span>CSV</span>
          </button>
        </div>

        {/* Selected Day Financial Summary Card */}
        <div className="p-3.5 bg-gradient-to-br from-stone-900 to-stone-800 rounded-3xl text-white shadow-soft grid grid-cols-3 gap-2 text-center text-xs">
          <div>
            <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider block">
              Day Sales
            </span>
            <span className="text-sm font-black text-white mt-0.5 block">
              {formatETB(daySummary.salesTotal)}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider block">
              Day Expenses
            </span>
            <span className="text-sm font-black text-rose-300 mt-0.5 block">
              -{formatETB(daySummary.expenseTotal)}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider block">
              Net Profit
            </span>
            <span
              className={`text-sm font-black mt-0.5 block ${
                daySummary.netPocketProfit >= 0 ? 'text-amber-300' : 'text-red-400'
              }`}
            >
              {daySummary.netPocketProfit >= 0 ? '+' : ''}{formatETB(daySummary.netPocketProfit)}
            </span>
          </div>
        </div>

        {/* Chronological Timeline Events */}
        {selectedDayDiary.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-3xl border border-stone-200 text-stone-400 space-y-2">
            <Clock className="w-8 h-8 mx-auto text-stone-300" />
            <p className="font-bold text-sm text-stone-700">No actions recorded on this date</p>
            <p className="text-xs text-stone-500 max-w-xs mx-auto">
              Tap another date on the calendar with indicator dots to view its complete diary.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {selectedDayDiary.map((evt, idx) => {
              const timeStr = new Date(evt.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              });

              // 1. Sale Event
              if (evt.type === 'sale') {
                const tx = evt.data;
                const paymentConfig = PAYMENT_METHOD_CONFIG[tx.paymentMethod] || {
                  label: tx.paymentMethod,
                  badgeClass: 'bg-stone-100 text-stone-800'
                };

                return (
                  <div
                    key={`sale_${tx.id}_${idx}`}
                    className="p-3 bg-white rounded-2xl border border-stone-200 shadow-2xs space-y-2"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                          <DollarSign className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <span className="font-black text-xs text-stone-900">
                              Sale #{tx.receiptNumber}
                            </span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${paymentConfig.badgeClass}`}>
                              {paymentConfig.label}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-500">
                            {timeStr} {tx.customerName && `• ${tx.customerName}`}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="font-black text-xs text-stone-900">
                          {formatETB(tx.totalRevenue)}
                        </span>
                        <p className="text-[10px] font-bold text-emerald-600">
                          +{formatETB(tx.totalProfit)} profit
                        </p>
                      </div>
                    </div>

                    {/* Line Items */}
                    <div className="space-y-1 bg-stone-50 p-2 rounded-xl border border-stone-100 text-xs">
                      {tx.items.map((i, iIdx) => (
                        <div key={iIdx} className="flex items-center justify-between text-stone-700">
                          <span className="truncate pr-2">
                            • {i.productName} ({i.size}) ×{i.quantity}
                          </span>
                          <span className="font-bold text-stone-900">
                            {formatETB(i.soldPrice * i.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* View / Share Digital Receipt Button */}
                    <div className="flex items-center justify-end pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setReceiptModal(tx);
                        }}
                        className="text-[11px] font-bold text-boutique-600 hover:text-boutique-800 flex items-center space-x-1 py-1 px-2 rounded-lg bg-boutique-50 hover:bg-boutique-100 active-press transition"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Share Receipt (Telegram / SMS / WhatsApp)</span>
                      </button>
                    </div>
                  </div>
                );
              }

              // 2. Expense Event
              if (evt.type === 'expense') {
                const exp = evt.data;
                return (
                  <div
                    key={`exp_${exp.id}_${idx}`}
                    className="p-3 bg-white rounded-2xl border border-stone-200 shadow-2xs flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center space-x-2.5">
                      <div className="w-7 h-7 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center font-bold shrink-0">
                        <TrendingDown className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="font-extrabold text-stone-900">{exp.note}</p>
                        <p className="text-[11px] text-stone-500">
                          {timeStr} • Paid via {exp.paymentMethod}
                        </p>
                      </div>
                    </div>
                    <span className="font-black text-rose-700 text-sm">
                      -{formatETB(exp.amount)}
                    </span>
                  </div>
                );
              }

              // 3. Debt Repayment Event
              if (evt.type === 'repayment') {
                const rep = evt.data;
                return (
                  <div
                    key={`rep_${rep.id}_${idx}`}
                    className="p-3 bg-amber-50/70 rounded-2xl border border-amber-200 shadow-2xs flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center space-x-2.5">
                      <div className="w-7 h-7 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center font-bold shrink-0">
                        <UserCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="font-extrabold text-stone-900">
                          Debt Repayment: {rep.customerName || 'Customer'}
                        </p>
                        <p className="text-[11px] text-stone-600">
                          {timeStr} • Collected on #{rep.receiptNumber} via {rep.method}
                        </p>
                      </div>
                    </div>
                    <span className="font-black text-emerald-700 text-sm">
                      +{formatETB(rep.amount)}
                    </span>
                  </div>
                );
              }

              // 4. Stock Adjustment Event
              if (evt.type === 'adjustment') {
                const adj = evt.data;
                return (
                  <div
                    key={`adj_${adj.id}_${idx}`}
                    className="p-3 bg-stone-50 rounded-2xl border border-stone-200 flex items-center justify-between text-xs text-stone-700"
                  >
                    <div className="flex items-center space-x-2">
                      <SlidersHorizontal className="w-4 h-4 text-stone-500" />
                      <div>
                        <p className="font-bold text-stone-900">
                          {adj.productName} ({adj.size})
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {timeStr} • {adj.reason} {adj.note ? `(${adj.note})` : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-black ${
                        adj.delta > 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {adj.delta > 0 ? `+${adj.delta}` : adj.delta} units
                    </span>
                  </div>
                );
              }

              return null;
            })}
          </div>
        )}
      </section>

      {/* Custom Date Range Export Modal */}
      {showCustomRangeModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-float">
            <div className="flex items-center justify-between border-b border-stone-200 pb-2">
              <h3 className="font-extrabold text-stone-900 text-sm flex items-center space-x-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Custom Date Range Export</span>
              </h3>
              <button
                onClick={() => setShowCustomRangeModal(false)}
                className="w-7 h-7 rounded-full bg-stone-100 flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleExportCustomRange} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">
                  Start Date:
                </label>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">
                  End Date:
                </label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-bold bg-white"
                />
              </div>

              <div className="pt-2 flex space-x-2">
                <button
                  type="button"
                  onClick={() => setShowCustomRangeModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-300 text-stone-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white text-xs font-black shadow-xs flex items-center justify-center space-x-1"
                >
                  <Download className="w-4 h-4" />
                  <span>Download CSV</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
