import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  PieChart as PieIcon,
  Award,
  Lightbulb,
  AlertTriangle,
  Clock,
  Layers,
  Wallet
} from 'lucide-react';
import { formatETB, PAYMENT_METHODS } from '../utils/constants';
import { playTapSound } from '../utils/sound';

const PERIOD_OPTIONS = [
  { id: 'today', label: 'Today', amLabel: 'ዛሬ' },
  { id: 'week', label: 'This Week', amLabel: 'ይህ ሳምንት' },
  { id: 'month', label: 'This Month', amLabel: 'ይህ ወር' },
  { id: 'all', label: 'All Time', amLabel: 'ሁሉም ጊዜ' }
];

const SOURCE_META = {
  shein: { label: 'Shein / Imported', color: '#7c3aed', bg: 'bg-violet-500' },
  merkato: { label: 'Merkato Wholesale', color: '#d97706', bg: 'bg-amber-500' },
  other: { label: 'Other / Custom', color: '#0284c7', bg: 'bg-sky-600' }
};

function getPeriodBounds(periodId) {
  const now = new Date();
  const end = now.getTime();
  if (periodId === 'all') {
    return { start: 0, end, prevStart: null, prevEnd: null };
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (periodId === 'today') {
    return {
      start: startOfToday,
      end,
      prevStart: startOfToday - 24 * 3600 * 1000,
      prevEnd: startOfToday - 1
    };
  }

  if (periodId === 'week') {
    const start = startOfToday - 6 * 24 * 3600 * 1000;
    return {
      start,
      end,
      prevStart: start - 7 * 24 * 3600 * 1000,
      prevEnd: start - 1
    };
  }

  // 'month' -> current calendar month (1st to now) vs previous month window
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const prevMonthEnd = startOfMonth - 1;
  return {
    start: startOfMonth,
    end,
    prevStart: prevMonthStart,
    prevEnd: prevMonthEnd
  };
}

function normalizeSourceKey(raw) {
  const val = String(raw || '').toLowerCase().trim();
  if (val.includes('shein') || val.includes('import')) return 'shein';
  if (val.includes('merkato')) return 'merkato';
  if (!val) return 'merkato';
  return 'other';
}

function calcDeltaPct(currentVal, prevVal) {
  if (prevVal === null || prevVal === undefined) return null;
  if (prevVal === 0) {
    if (currentVal === 0) return 0;
    return null;
  }
  return ((currentVal - prevVal) / Math.abs(prevVal)) * 100;
}

function DeltaBadge({ pct }) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return null;
  const isUp = pct >= 0;
  return (
    <span
      className={`inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black ${
        isUp ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
      }`}
    >
      {isUp ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
      <span>
        {isUp ? '+' : ''}
        {pct.toFixed(1)}%
      </span>
    </span>
  );
}

export default function AnalyticsDashboard({
  transactions = [],
  products = [],
  expenses = []
}) {
  const [period, setPeriod] = useState('today');
  const [selectedTrendIndex, setSelectedTrendIndex] = useState(null);
  const [insightLang, setInsightLang] = useState('en');

  const analytics = useMemo(() => {
    const productMap = new Map();
    products.forEach((p) => {
      if (p?.id) productMap.set(p.id, p);
    });

    const validTx = transactions.filter((t) => !t?.isVoided);
    const { start, end, prevStart, prevEnd } = getPeriodBounds(period);

    const filterByWindow = (list, s, e) =>
      list.filter((item) => {
        const ts = new Date(item.timestamp || item.createdAt || Date.now()).getTime();
        return ts >= s && ts <= e;
      });

    const curTx = period === 'all' ? validTx : filterByWindow(validTx, start, end);
    const curExpenses = period === 'all' ? expenses : filterByWindow(expenses, start, end);
    const prevTx = prevStart !== null ? filterByWindow(validTx, prevStart, prevEnd) : [];
    const prevExpenses =
      prevStart !== null ? filterByWindow(expenses, prevStart, prevEnd) : [];

    const summarize = (txList, expList) => {
      let revenue = 0;
      let cost = 0;
      let unpaidDebt = 0;
      txList.forEach((tx) => {
        revenue += Number(tx.totalRevenue || 0);
        cost += Number(tx.totalCost || 0);
        if (!tx.isPaid && Number(tx.debtAmount) > 0) {
          unpaidDebt += Number(tx.debtAmount || 0);
        }
      });
      const totalExpenses = expList.reduce((acc, ex) => acc + Number(ex.amount || 0), 0);
      const grossProfit = revenue - cost;
      const netProfit = grossProfit - totalExpenses;
      const marginPct = revenue > 0 ? (grossProfit / revenue) * 100 : 0;
      const aov = txList.length > 0 ? revenue / txList.length : 0;
      return {
        revenue,
        cost,
        totalExpenses,
        grossProfit,
        netProfit,
        marginPct,
        aov,
        unpaidDebt,
        count: txList.length
      };
    };

    const currentMetrics = summarize(curTx, curExpenses);
    const prevMetrics = prevStart !== null ? summarize(prevTx, prevExpenses) : null;

    // 1. Trend Buckets for Interactive SVG Chart
    const buildBuckets = () => {
      if (period === 'today') {
        const slots = [
          { key: '8-11', label: 'Morning', hMin: 0, hMax: 11 },
          { key: '11-14', label: 'Midday', hMin: 11, hMax: 14 },
          { key: '14-17', label: 'Afternoon', hMin: 14, hMax: 17 },
          { key: '17-20', label: 'Evening', hMin: 17, hMax: 20 },
          { key: '20-24', label: 'Night', hMin: 20, hMax: 24 }
        ];
        return slots.map((s) => {
          const slice = curTx.filter((tx) => {
            const hr = new Date(tx.timestamp).getHours();
            return hr >= s.hMin && hr < s.hMax;
          });
          const rev = slice.reduce((a, t) => a + Number(t.totalRevenue || 0), 0);
          const net = slice.reduce((a, t) => a + Number(t.totalProfit || 0), 0);
          return { label: s.label, revenue: rev, netProfit: net, count: slice.length };
        });
      }

      if (period === 'week') {
        const days = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setHours(0, 0, 0, 0);
          d.setDate(d.getDate() - i);
          const dayStart = d.getTime();
          const dayEnd = dayStart + 24 * 3600 * 1000 - 1;
          const slice = curTx.filter((tx) => {
            const ts = new Date(tx.timestamp).getTime();
            return ts >= dayStart && ts <= dayEnd;
          });
          const expSlice = curExpenses.filter((ex) => {
            const ts = new Date(ex.timestamp).getTime();
            return ts >= dayStart && ts <= dayEnd;
          });
          const rev = slice.reduce((a, t) => a + Number(t.totalRevenue || 0), 0);
          const gross = slice.reduce((a, t) => a + Number(t.totalProfit || 0), 0);
          const expSum = expSlice.reduce((a, e) => a + Number(e.amount || 0), 0);
          days.push({
            label: d.toLocaleDateString('en-US', { weekday: 'short' }),
            revenue: rev,
            netProfit: gross - expSum,
            count: slice.length
          });
        }
        return days;
      }

      if (period === 'month') {
        const weeks = [1, 2, 3, 4, 5].map((w) => ({
          label: `Wk ${w}`,
          revenue: 0,
          netProfit: 0,
          count: 0
        }));
        curTx.forEach((tx) => {
          const dom = new Date(tx.timestamp).getDate();
          const idx = Math.min(4, Math.floor((dom - 1) / 7));
          weeks[idx].revenue += Number(tx.totalRevenue || 0);
          weeks[idx].netProfit += Number(tx.totalProfit || 0);
          weeks[idx].count += 1;
        });
        curExpenses.forEach((ex) => {
          const dom = new Date(ex.timestamp).getDate();
          const idx = Math.min(4, Math.floor((dom - 1) / 7));
          weeks[idx].netProfit -= Number(ex.amount || 0);
        });
        return weeks;
      }

      // 'all' -> group by month (last up to 6 months)
      const monthMap = new Map();
      curTx.forEach((tx) => {
        const d = new Date(tx.timestamp);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-US', { month: 'short' });
        const cur = monthMap.get(key) || { key, label, revenue: 0, netProfit: 0, count: 0 };
        cur.revenue += Number(tx.totalRevenue || 0);
        cur.netProfit += Number(tx.totalProfit || 0);
        cur.count += 1;
        monthMap.set(key, cur);
      });
      curExpenses.forEach((ex) => {
        const d = new Date(ex.timestamp);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-US', { month: 'short' });
        const cur = monthMap.get(key) || { key, label, revenue: 0, netProfit: 0, count: 0 };
        cur.netProfit -= Number(ex.amount || 0);
        monthMap.set(key, cur);
      });
      const sorted = Array.from(monthMap.values()).sort((a, b) => a.key.localeCompare(b.key));
      return sorted.length > 0 ? sorted.slice(-6) : [{ label: 'Now', revenue: 0, netProfit: 0, count: 0 }];
    };
    const trendBuckets = buildBuckets();

    // 2. Payment Channel Split (Collected + Debt Split)
    const channels = {
      cash: { label: 'Cash', color: '#059669', amount: 0 },
      telebirr: { label: 'Telebirr', color: '#0284c7', amount: 0 },
      cbe_birr: { label: 'CBE Birr', color: '#7c3aed', amount: 0 },
      credit: { label: 'Unpaid Debt', color: '#d97706', amount: 0 }
    };
    curTx.forEach((tx) => {
      if (tx.paymentMethod === PAYMENT_METHODS.CREDIT) {
        if (Number(tx.paidAmount) > 0 && tx.downpaymentMethod && channels[tx.downpaymentMethod]) {
          channels[tx.downpaymentMethod].amount += Number(tx.paidAmount || 0);
        }
        channels.credit.amount += Number(tx.debtAmount || 0);
      } else if (channels[tx.paymentMethod]) {
        channels[tx.paymentMethod].amount += Number(tx.totalRevenue || 0);
      } else {
        channels.cash.amount += Number(tx.totalRevenue || 0);
      }
    });
    const channelList = Object.entries(channels).map(([id, c]) => ({ id, ...c }));
    const channelTotal = channelList.reduce((acc, c) => acc + c.amount, 0);

    // 3. Supplier & Source Profitability + 4. Top 5 Best-Selling Items
    const sourceStats = {
      shein: { id: 'shein', ...SOURCE_META.shein, revenue: 0, profit: 0, units: 0 },
      merkato: { id: 'merkato', ...SOURCE_META.merkato, revenue: 0, profit: 0, units: 0 },
      other: { id: 'other', ...SOURCE_META.other, revenue: 0, profit: 0, units: 0 }
    };
    const itemStatsMap = new Map();
    const hourBuckets = new Array(24).fill(0);

    curTx.forEach((tx) => {
      const hr = new Date(tx.timestamp).getHours();
      if (hr >= 0 && hr < 24) hourBuckets[hr] += 1;

      (tx.items || []).forEach((item) => {
        const qty = Number(item.quantity) || 1;
        const unitSell = Number(item.soldPrice ?? item.price ?? item.unitPrice ?? 0);
        const unitCost = Number(item.costPrice ?? 0);
        const lineRev = unitSell * qty;
        const lineProfit = (unitSell - unitCost) * qty;
        const linkedProd = productMap.get(item.productId);
        const srcKey = normalizeSourceKey(item.sourceType || linkedProd?.sourceType);

        sourceStats[srcKey].revenue += lineRev;
        sourceStats[srcKey].profit += lineProfit;
        sourceStats[srcKey].units += qty;

        const name = item.name || item.productName || 'Boutique Item';
        const size = item.size || 'Std';
        const itemKey = `${name}___${size}`;
        const existing = itemStatsMap.get(itemKey) || {
          key: itemKey,
          name,
          size,
          units: 0,
          revenue: 0,
          profit: 0
        };
        existing.units += qty;
        existing.revenue += lineRev;
        existing.profit += lineProfit;
        itemStatsMap.set(itemKey, existing);
      });
    });

    const sourceRows = Object.values(sourceStats).sort((a, b) => b.profit - a.profit);
    const totalSourceProfit = sourceRows.reduce((acc, s) => acc + Math.max(0, s.profit), 0);

    const topItems = Array.from(itemStatsMap.values())
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
      .slice(0, 5);

    // 5. Smart Analyst Insights Computation
    let peakHour = -1;
    let peakCount = 0;
    hourBuckets.forEach((cnt, hr) => {
      if (cnt > peakCount) {
        peakCount = cnt;
        peakHour = hr;
      }
    });

    const bestSource = sourceRows[0];
    const bestSourceProfitShare =
      bestSource && totalSourceProfit > 0
        ? Math.round((Math.max(0, bestSource.profit) / totalSourceProfit) * 100)
        : 0;
    const bestSourceMargin =
      bestSource && bestSource.revenue > 0
        ? Math.round((bestSource.profit / bestSource.revenue) * 100)
        : 0;

    const lowStockProducts = products.filter((p) => {
      const totalQty = Object.values(p.sizes || {}).reduce((acc, q) => acc + (Number(q) || 0), 0);
      return totalQty > 0 && totalQty <= 2;
    });

    const topProduct = topItems[0] || null;

    return {
      currentMetrics,
      prevMetrics,
      trendBuckets,
      channelList,
      channelTotal,
      sourceRows,
      topItems,
      peakHour,
      peakCount,
      bestSource,
      bestSourceProfitShare,
      bestSourceMargin,
      lowStockCount: lowStockProducts.length,
      topProduct
    };
  }, [transactions, products, expenses, period]);

  const {
    currentMetrics,
    prevMetrics,
    trendBuckets,
    channelList,
    channelTotal,
    sourceRows,
    topItems,
    peakHour,
    peakCount,
    bestSource,
    bestSourceProfitShare,
    bestSourceMargin,
    lowStockCount,
    topProduct
  } = analytics;

  // Format hour helper e.g. 16 -> "4 PM"
  const formatHour = (hr) => {
    if (hr < 0) return 'N/A';
    const ampm = hr >= 12 ? 'PM' : 'AM';
    const h12 = hr % 12 || 12;
    return `${h12}:00 ${ampm}`;
  };

  // SVG Trend Geometry
  const svgW = 320;
  const svgH = 128;
  const padX = 18;
  const padTop = 16;
  const padBottom = 24;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padTop - padBottom;
  const maxTrendVal = Math.max(
    1,
    ...trendBuckets.map((b) => Math.max(b.revenue, b.netProfit, 0))
  );

  const getPointX = (idx) => {
    if (trendBuckets.length <= 1) return padX + plotW / 2;
    return padX + (idx / (trendBuckets.length - 1)) * plotW;
  };
  const getPointY = (val) => {
    const clamped = Math.max(0, Number(val) || 0);
    return padTop + plotH - (clamped / maxTrendVal) * plotH;
  };

  const revenuePoints = trendBuckets
    .map((b, i) => `${getPointX(i)},${getPointY(b.revenue)}`)
    .join(' ');
  const profitPoints = trendBuckets
    .map((b, i) => `${getPointX(i)},${getPointY(b.netProfit)}`)
    .join(' ');
  const activeBucket =
    selectedTrendIndex !== null && trendBuckets[selectedTrendIndex]
      ? trendBuckets[selectedTrendIndex]
      : null;

  // Donut Ring Math
  const donutRadius = 38;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let accumulatedDash = 0;

  const maxSourceRev = Math.max(1, ...sourceRows.map((s) => s.revenue));

  return (
    <div className="space-y-3.5">
      {/* Executive BI Header & Time Period Selector */}
      <div className="bg-white rounded-3xl p-4 border border-stone-200 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-stone-900 text-amber-400 flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-stone-900 leading-tight">
                Boutique BI &amp; Profit Analytics
              </h3>
              <p className="text-[10px] font-semibold text-stone-500">
                100% On-Device Executive Metrics · Zero Cloud Delay
              </p>
            </div>
          </div>

          <div className="flex bg-stone-100 p-1 rounded-xl border border-stone-200">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  setPeriod(opt.id);
                  setSelectedTrendIndex(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition ${
                  period === opt.id
                    ? 'bg-stone-900 text-white shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 5 Executive KPI Cards with Period-over-Period Trend Delta Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <div className="p-2.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[9px] font-bold uppercase tracking-wider text-stone-500">
                Gross Revenue
              </span>
              <DeltaBadge
                pct={
                  prevMetrics
                    ? calcDeltaPct(currentMetrics.revenue, prevMetrics.revenue)
                    : null
                }
              />
            </div>
            <p className="text-sm font-black text-stone-950 truncate">
              {formatETB(currentMetrics.revenue)}
            </p>
          </div>

          <div className="p-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                Net Profit
              </span>
              <DeltaBadge
                pct={
                  prevMetrics
                    ? calcDeltaPct(currentMetrics.netProfit, prevMetrics.netProfit)
                    : null
                }
              />
            </div>
            <p
              className={`text-sm font-black truncate ${
                currentMetrics.netProfit >= 0 ? 'text-emerald-800' : 'text-rose-700'
              }`}
            >
              {formatETB(currentMetrics.netProfit)}
            </p>
          </div>

          <div className="p-2.5 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[9px] font-bold uppercase tracking-wider text-sky-700">
                Gross Margin
              </span>
              <DeltaBadge
                pct={
                  prevMetrics
                    ? calcDeltaPct(currentMetrics.marginPct, prevMetrics.marginPct)
                    : null
                }
              />
            </div>
            <p className="text-sm font-black text-sky-900">
              {currentMetrics.marginPct.toFixed(1)}%
            </p>
          </div>

          <div className="p-2.5 rounded-2xl bg-violet-50/70 border border-violet-200 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[9px] font-bold uppercase tracking-wider text-violet-700">
                Avg Order (AOV)
              </span>
              <DeltaBadge
                pct={
                  prevMetrics ? calcDeltaPct(currentMetrics.aov, prevMetrics.aov) : null
                }
              />
            </div>
            <p className="text-sm font-black text-violet-950 truncate">
              {formatETB(Math.round(currentMetrics.aov))}
            </p>
          </div>

          <div className="col-span-2 sm:col-span-1 p-2.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[9px] font-bold uppercase tracking-wider text-amber-800">
                Uncollected Debt
              </span>
            </div>
            <p className="text-sm font-black text-amber-950 truncate">
              {formatETB(currentMetrics.unpaidDebt)}
            </p>
          </div>
        </div>
      </div>

      {/* Smart Analyst Insights Box (EN / AM Bilingual) */}
      <div className="bg-gradient-to-br from-amber-50 via-white to-stone-50 rounded-3xl p-4 border border-amber-200/80 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Lightbulb className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-black text-stone-900">
                {insightLang === 'am' ? 'የዳታ ተንታኝ ማጠቃለያ (Smart Insights)' : 'Smart Analyst Insights'}
              </h4>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setInsightLang((prev) => (prev === 'en' ? 'am' : 'en'));
            }}
            className="px-2 py-1 rounded-lg bg-white border border-amber-300 text-[10px] font-extrabold text-amber-900 hover:bg-amber-50"
          >
            {insightLang === 'en' ? 'አማርኛ' : 'English'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
          <div className="p-2.5 rounded-2xl bg-white border border-stone-200/80 flex items-start space-x-2">
            <Clock className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-stone-900">
                {insightLang === 'am' ? 'ከፍተኛ የሽያጭ ሰዓት' : 'Peak Shopping Hour'}
              </p>
              <p className="text-stone-600 text-[10px] leading-snug mt-0.5">
                {peakCount > 0
                  ? insightLang === 'am'
                    ? `ከፍተኛው ሽያጭ በ ${formatHour(peakHour)} (${peakCount} ደንበኞች)`
                    : `Busiest hour: ${formatHour(peakHour)} (${peakCount} orders)`
                  : insightLang === 'am'
                  ? 'በዚህ ጊዜ ሽያጭ የለም'
                  : 'No sales recorded yet in this window'}
              </p>
            </div>
          </div>

          <div className="p-2.5 rounded-2xl bg-white border border-stone-200/80 flex items-start space-x-2">
            <Layers className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-stone-900">
                {insightLang === 'am' ? 'አትራፊው ምንጭ' : 'Top Profit Source'}
              </p>
              <p className="text-stone-600 text-[10px] leading-snug mt-0.5">
                {bestSource && bestSource.revenue > 0
                  ? insightLang === 'am'
                    ? `${bestSource.label}: ${bestSourceProfitShare}% የትርፍ ድርሻ (${bestSourceMargin}% ትርፍ)`
                    : `${bestSource.label} drove ${bestSourceProfitShare}% of profit (${bestSourceMargin}% margin)`
                  : insightLang === 'am'
                  ? 'በሽያጭ ሲጀመር ይታያል'
                  : 'Complete a sale to compare sourcing margins'}
              </p>
            </div>
          </div>

          <div className="p-2.5 rounded-2xl bg-white border border-stone-200/80 flex items-start space-x-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-stone-900">
                {insightLang === 'am' ? 'የዕቃ ሁኔታ ማስጠንቀቂያ' : 'Catalog & Restock Alert'}
              </p>
              <p className="text-stone-600 text-[10px] leading-snug mt-0.5">
                {topProduct
                  ? insightLang === 'am'
                    ? `ተፈላጊ: ${topProduct.name} (${topProduct.size}) · ${lowStockCount} ዕቃዎች ሊያልቁ ነው`
                    : `Top SKU: ${topProduct.name} (${topProduct.size}) · ${lowStockCount} low-stock items (≤2 left)`
                  : insightLang === 'am'
                  ? `${lowStockCount} ዕቃዎች ከ2 በታች ቀርተዋል`
                  : `${lowStockCount} catalog items have ≤2 units remaining`}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Grid: Trend Chart + Payment Channel Donut */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Chart A: Revenue vs Net Profit Trend SVG */}
        <div className="bg-white rounded-3xl p-4 border border-stone-200 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-black text-stone-900">
                Revenue vs. Net Profit Trend
              </h4>
              <p className="text-[10px] text-stone-500">Tap any point to inspect exact Birr values</p>
            </div>
            <div className="flex items-center space-x-2 text-[9px] font-bold">
              <span className="flex items-center space-x-1 text-sky-700">
                <span className="w-2 h-2 rounded-full bg-sky-600 inline-block" />
                <span>Revenue</span>
              </span>
              <span className="flex items-center space-x-1 text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                <span>Profit</span>
              </span>
            </div>
          </div>

          {activeBucket && (
            <div className="px-2.5 py-1.5 rounded-xl bg-stone-900 text-white text-[10px] flex items-center justify-between">
              <span className="font-bold text-amber-300">
                {activeBucket.label} ({activeBucket.count} sales)
              </span>
              <span>
                Rev: <strong>{formatETB(activeBucket.revenue)}</strong> · Net:{' '}
                <strong className="text-emerald-300">{formatETB(activeBucket.netProfit)}</strong>
              </span>
            </div>
          )}

          <div className="w-full overflow-hidden">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-36 select-none">
              {/* Baseline & Mid Grid Lines */}
              <line
                x1={padX}
                y1={padTop + plotH / 2}
                x2={svgW - padX}
                y2={padTop + plotH / 2}
                stroke="#e7e5e4"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <line
                x1={padX}
                y1={padTop + plotH}
                x2={svgW - padX}
                y2={padTop + plotH}
                stroke="#d6d3d1"
                strokeWidth="1"
              />

              {/* Revenue Line */}
              {trendBuckets.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={revenuePoints}
                />
              )}

              {/* Net Profit Line */}
              {trendBuckets.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={profitPoints}
                />
              )}

              {/* Interactive Data Nodes & X-axis Labels */}
              {trendBuckets.map((b, i) => {
                const cx = getPointX(i);
                const cyRev = getPointY(b.revenue);
                const cyProf = getPointY(b.netProfit);
                const isSel = selectedTrendIndex === i;
                return (
                  <g
                    key={b.label}
                    className="cursor-pointer"
                    onClick={() => {
                      playTapSound();
                      setSelectedTrendIndex(isSel ? null : i);
                    }}
                  >
                    <rect
                      x={cx - 18}
                      y={padTop - 6}
                      width="36"
                      height={plotH + 24}
                      fill="transparent"
                    />
                    <circle
                      cx={cx}
                      cy={cyRev}
                      r={isSel ? 5 : 3.5}
                      fill="#0284c7"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={cx}
                      cy={cyProf}
                      r={isSel ? 5 : 3.5}
                      fill="#059669"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <text
                      x={cx}
                      y={svgH - 6}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight={isSel ? '800' : '600'}
                      fill={isSel ? '#1c1917' : '#78716c'}
                    >
                      {b.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Chart B: Payment Channel Split SVG Donut */}
        <div className="bg-white rounded-3xl p-4 border border-stone-200 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-black text-stone-900 flex items-center space-x-1.5">
                <PieIcon className="w-3.5 h-3.5 text-boutique-600" />
                <span>Payment Channel Split</span>
              </h4>
              <p className="text-[10px] text-stone-500">Cash vs. Telebirr vs. CBE Birr vs. Credit</p>
            </div>
          </div>

          <div className="flex items-center gap-4 pt-1">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r={donutRadius}
                  fill="transparent"
                  stroke="#f5f5f4"
                  strokeWidth="14"
                />
                {channelTotal > 0 &&
                  channelList.map((ch) => {
                    if (ch.amount <= 0) return null;
                    const segLen = (ch.amount / channelTotal) * donutCircumference;
                    const dashOffset = -accumulatedDash;
                    accumulatedDash += segLen;
                    return (
                      <circle
                        key={ch.id}
                        cx="50"
                        cy="50"
                        r={donutRadius}
                        fill="transparent"
                        stroke={ch.color}
                        strokeWidth="14"
                        strokeDasharray={`${segLen} ${donutCircumference - segLen}`}
                        strokeDashoffset={dashOffset}
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <Wallet className="w-3.5 h-3.5 text-stone-400" />
                <span className="text-[9px] font-bold text-stone-500">Total</span>
                <span className="text-[10px] font-black text-stone-900 leading-none">
                  {channelTotal >= 1000
                    ? `${(channelTotal / 1000).toFixed(1)}k`
                    : Math.round(channelTotal)}
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-1.5 min-w-0">
              {channelList.map((ch) => {
                const pct = channelTotal > 0 ? Math.round((ch.amount / channelTotal) * 100) : 0;
                return (
                  <div key={ch.id} className="flex items-center justify-between text-[11px] gap-2">
                    <div className="flex items-center space-x-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: ch.color }}
                      />
                      <span className="font-bold text-stone-700 truncate">{ch.label}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-black text-stone-900">{pct}%</span>
                      <span className="text-[9px] text-stone-400 ml-1">
                        ({ch.amount.toLocaleString()})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Supplier & Source Profitability + Top 5 Best-Selling Items */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Chart C: Source Profitability Comparison */}
        <div className="bg-white rounded-3xl p-4 border border-stone-200 shadow-2xs space-y-3">
          <div>
            <h4 className="text-xs font-black text-stone-900">
              Supplier &amp; Source Profitability
            </h4>
            <p className="text-[10px] text-stone-500">
              Shein Imported vs. Merkato Wholesale vs. Other Sources
            </p>
          </div>

          <div className="space-y-2.5">
            {sourceRows.map((src) => {
              const revPctWidth = Math.max(4, Math.round((src.revenue / maxSourceRev) * 100));
              const srcMargin =
                src.revenue > 0 ? Math.round((src.profit / src.revenue) * 100) : 0;
              return (
                <div key={src.id} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-extrabold text-stone-800">{src.label}</span>
                    <span className="text-[10px] font-bold text-stone-600">
                      {src.units} units · Profit{' '}
                      <strong className="text-emerald-700">{formatETB(src.profit)}</strong> ({srcMargin}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${src.bg}`}
                      style={{ width: `${src.revenue > 0 ? revPctWidth : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart D: Top 5 Best-Selling Items & Sizes Leaderboard */}
        <div className="bg-white rounded-3xl p-4 border border-stone-200 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-black text-stone-900 flex items-center space-x-1.5">
                <Award className="w-3.5 h-3.5 text-amber-500" />
                <span>Top 5 Best-Selling Items &amp; Sizes</span>
              </h4>
              <p className="text-[10px] text-stone-500">Ranked by units sold in selected period</p>
            </div>
          </div>

          {topItems.length === 0 ? (
            <div className="py-6 text-center text-xs text-stone-400">
              No completed sales in this period yet.
            </div>
          ) : (
            <div className="space-y-2">
              {topItems.map((item, idx) => (
                <div
                  key={item.key}
                  className="p-2 rounded-xl bg-stone-50 border border-stone-200/80 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center space-x-2 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0 ${
                        idx === 0
                          ? 'bg-amber-400 text-stone-950'
                          : idx === 1
                          ? 'bg-stone-300 text-stone-900'
                          : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-stone-900 truncate">
                        {item.name}
                      </p>
                      <p className="text-[10px] text-stone-500">
                        Size: <strong className="text-stone-700">{item.size}</strong> ·{' '}
                        {item.units} sold
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-black text-stone-950">
                      {formatETB(item.revenue)}
                    </p>
                    <p className="text-[10px] font-bold text-emerald-700">
                      +{formatETB(item.profit)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
