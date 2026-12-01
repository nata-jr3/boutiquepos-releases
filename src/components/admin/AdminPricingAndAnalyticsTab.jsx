import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Save,
  CheckCircle2,
  BarChart3,
  TrendingUp,
  ShieldAlert,
  Lock,
  AlertTriangle,
  Info
} from 'lucide-react';
import { formatETB } from '../../utils/constants';

export function DynamicPricingManager({ subscriptionPricing = [], onSavePricing }) {
  const [drafts, setDrafts] = useState(subscriptionPricing);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setDrafts(subscriptionPricing);
  }, [subscriptionPricing]);

  const updateRow = (tierKey, field, rawVal) => {
    setDrafts((prev) =>
      prev.map((row) => {
        if (row.plan_tier !== tierKey) return row;
        const next = { ...row, [field]: rawVal };
        if (field === 'price_etb') {
          const price = Math.max(0, Number(rawVal) || 0);
          const months = Math.max(1, Number(row.duration_months) || 1);
          const eff = Math.round(price / months);
          next.effective_monthly_etb = eff;
          next.effective_monthly_label = `${eff} ETB/mo`;
        }
        return next;
      })
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    await onSavePricing(drafts);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3500);
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-amber-400" />
            <span>Dynamic Subscription Pricing Manager</span>
          </h2>
          <p className="text-xs text-stone-400">
            Update plan ETB prices and effective monthly labels live across Telebirr checkout & paywall without redeploying.
          </p>
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs inline-flex items-center gap-1.5 shadow-md"
        >
          <Save className="w-4 h-4" />
          <span>Save Live Pricing</span>
        </button>
      </div>

      {savedBanner && (
        <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-700 text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Dynamic subscription pricing saved & synced to database.</span>
        </div>
      )}

      <div className="bg-stone-900/90 border border-stone-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-stone-950 text-stone-400 uppercase text-[10px] tracking-wider border-b border-stone-800">
            <tr>
              <th className="py-3 px-4">Tier</th>
              <th className="py-3 px-4">Duration</th>
              <th className="py-3 px-4">Total Price (ETB)</th>
              <th className="py-3 px-4">Effective Monthly Label</th>
              <th className="py-3 px-4">Promo Badge</th>
              <th className="py-3 px-4">Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800">
            {drafts.map((row) => (
              <tr key={row.plan_tier} className="hover:bg-stone-800/30">
                <td className="py-3 px-4">
                  <div className="font-bold text-white">{row.label}</div>
                  <div className="font-mono text-[10px] text-stone-400">{row.plan_tier}</div>
                </td>
                <td className="py-3 px-4 text-stone-300 font-semibold">
                  {row.duration_months} mo ({row.duration_days}d)
                </td>
                <td className="py-3 px-4">
                  <input
                    type="number"
                    min="1"
                    value={row.price_etb}
                    onChange={(e) => updateRow(row.plan_tier, 'price_etb', e.target.value)}
                    className="w-28 px-2.5 py-1.5 rounded-lg bg-stone-950 border border-stone-700 text-amber-300 font-black font-mono"
                  />
                </td>
                <td className="py-3 px-4">
                  <input
                    type="text"
                    value={row.effective_monthly_label}
                    onChange={(e) => updateRow(row.plan_tier, 'effective_monthly_label', e.target.value)}
                    className="w-32 px-2.5 py-1.5 rounded-lg bg-stone-950 border border-stone-700 text-emerald-300 font-bold"
                  />
                </td>
                <td className="py-3 px-4">
                  <input
                    type="text"
                    value={row.badge || ''}
                    onChange={(e) => updateRow(row.plan_tier, 'badge', e.target.value)}
                    className="w-56 px-2.5 py-1.5 rounded-lg bg-stone-950 border border-stone-700 text-stone-200"
                  />
                </td>
                <td className="py-3 px-4">
                  <input
                    type="checkbox"
                    checked={row.is_active !== false}
                    onChange={(e) => updateRow(row.plan_tier, 'is_active', e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </form>
  );
}

export function AdminRevenueAnalyticsTab({ tenants = [], paymentSubmissions = [], dynamicPricing = [] }) {
  const approvedSubs = paymentSubmissions.filter((s) => s.status === 'approved');
  const historyPayments = tenants.flatMap((t) =>
    (t.paymentHistory || []).map((ph) => ({
      amount: Number(ph.amount) || 500,
      planId: ph.planId || (ph.periodDays >= 730 ? '2_years' : ph.periodDays >= 365 ? '1_year' : ph.periodDays >= 180 ? '6_months' : ph.periodDays >= 90 ? '3_months' : '1_month'),
      days: Number(ph.periodDays) || 30,
      shopName: t.shopName,
      txId: ph.txId,
      date: ph.approvedAt
    }))
  );

  // Merge unique verified transactions
  const ledgerMap = new Map();
  historyPayments.forEach((h) => ledgerMap.set(h.txId || Math.random().toString(), h));
  approvedSubs.forEach((s) => {
    if (!ledgerMap.has(s.telebirr_tx_id)) {
      const days = Number(s.plan_days) || 30;
      ledgerMap.set(s.telebirr_tx_id, {
        amount: Number(s.amount_etb) || 500,
        planId: s.selected_plan || '1_month',
        days,
        shopName: s.shop_name,
        txId: s.telebirr_tx_id,
        date: s.verified_at || s.created_at
      });
    }
  });
  const verifiedPayments = Array.from(ledgerMap.values());
  const totalRevenue = verifiedPayments.reduce((sum, p) => sum + p.amount, 0);

  // Normalized MRR across multi-month tiers
  const tierMonths = {
    '1_month': 1,
    '3_months': 3,
    '6_months': 6,
    '1_year': 12,
    '2_years': 24
  };
  const activePaidTenants = tenants.filter((t) => t.status === 'active_paid');
  const normalizedMRR = activePaidTenants.reduce((sum, t) => {
    const lastPay = t.paymentHistory?.[0];
    const planKey = lastPay?.planId || t.planTier || '1_month';
    const months = tierMonths[planKey] || 1;
    const price =
      Number(lastPay?.amount) ||
      dynamicPricing.find((p) => p.plan_tier === planKey)?.price_etb ||
      500;
    return sum + Math.round(price / months);
  }, 0);

  const renewalRate =
    tenants.length > 0
      ? ((activePaidTenants.length / tenants.length) * 100).toFixed(1)
      : '0.0';

  const tierBreakdown = ['1_month', '3_months', '6_months', '1_year', '2_years'].map((tierKey) => {
    const count = activePaidTenants.filter(
      (t) => (t.paymentHistory?.[0]?.planId || t.planTier || '1_month') === tierKey
    ).length;
    const rev = verifiedPayments
      .filter((p) => p.planId === tierKey)
      .reduce((s, p) => s + p.amount, 0);
    return { tierKey, count, rev };
  });
  const maxTierRev = Math.max(1000, ...tierBreakdown.map((b) => b.rev));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-400" />
            <span>Revenue Analytics & Normalized MRR</span>
          </h2>
          <p className="text-xs text-stone-400">
            Normalized monthly recurring revenue (dividing 3M/6M/1Y/2Y packages) and tier distribution.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-stone-900 border border-stone-800">
          <div className="text-xs text-stone-400 font-bold">Total Verified Revenue</div>
          <div className="text-2xl font-black text-amber-300 mt-1">{formatETB(totalRevenue)}</div>
          <div className="text-[11px] text-stone-500 mt-1">{verifiedPayments.length} verified Telebirr TXs</div>
        </div>
        <div className="p-4 rounded-2xl bg-stone-900 border border-stone-800">
          <div className="text-xs text-stone-400 font-bold flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            <span>Normalized MRR</span>
          </div>
          <div className="text-2xl font-black text-emerald-400 mt-1">{formatETB(normalizedMRR)}</div>
          <div className="text-[11px] text-stone-500 mt-1">Normalized across 1M–2Y active plans</div>
        </div>
        <div className="p-4 rounded-2xl bg-stone-900 border border-stone-800">
          <div className="text-xs text-stone-400 font-bold">Active Conversion / Renewal Rate</div>
          <div className="text-2xl font-black text-sky-400 mt-1">{renewalRate}%</div>
          <div className="text-[11px] text-stone-500 mt-1">{activePaidTenants.length} of {tenants.length} boutiques paid</div>
        </div>
      </div>

      {/* SVG Tier Breakdown Chart */}
      <div className="p-5 rounded-2xl bg-stone-900 border border-stone-800 space-y-3">
        <div className="text-xs font-black text-stone-200 uppercase tracking-wider">
          Subscriptions & Revenue by Tier
        </div>
        <div className="space-y-3">
          {tierBreakdown.map((row) => {
            const widthPct = Math.max(4, Math.round((row.rev / maxTierRev) * 100));
            return (
              <div key={row.tierKey} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-mono font-bold text-stone-200">{row.tierKey} ({row.count} active)</span>
                  <span className="font-bold text-amber-300">{formatETB(row.rev)}</span>
                </div>
                <div className="w-full h-3 rounded-full bg-stone-950 overflow-hidden border border-stone-800">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 rounded-full transition-all"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function AdminSecurityEventsTab({ securityAuditLogs = [] }) {
  const [severityFilter, setSeverityFilter] = useState('all');

  const filtered = securityAuditLogs.filter((ev) => {
    if (severityFilter !== 'all' && ev.severity !== severityFilter) return false;
    return true;
  });

  const criticalCount = securityAuditLogs.filter((e) => e.severity === 'critical').length;
  const warningCount = securityAuditLogs.filter((e) => e.severity === 'warning').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-400" />
            <span>Immutable Security Events & Tamper Feed</span>
          </h2>
          <p className="text-xs text-stone-400">
            Real-time audit trail of signature failures, replay attacks, clock rollbacks, rate limits, and admin actions.
          </p>
        </div>

        <div className="flex gap-2">
          {[
            { id: 'all', label: `All (${securityAuditLogs.length})` },
            { id: 'critical', label: `Critical (${criticalCount})` },
            { id: 'warning', label: `Warnings (${warningCount})` },
            { id: 'info', label: 'Info' }
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSeverityFilter(p.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                severityFilter === p.id
                  ? 'bg-red-500 text-white border-red-400'
                  : 'bg-stone-900 text-stone-300 border-stone-800'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-stone-900/90 border border-stone-800 rounded-2xl divide-y divide-stone-800/80">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-stone-500 text-xs">
            <Lock className="w-6 h-6 mx-auto mb-2 text-stone-600" />
            No security events recorded in this filter yet.
          </div>
        ) : (
          filtered.map((ev) => {
            const isCrit = ev.severity === 'critical';
            const isWarn = ev.severity === 'warning';
            return (
              <div key={ev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 p-1.5 rounded-lg border ${
                      isCrit
                        ? 'bg-red-950 text-red-400 border-red-800'
                        : isWarn
                        ? 'bg-amber-950 text-amber-400 border-amber-800'
                        : 'bg-sky-950 text-sky-400 border-sky-800'
                    }`}
                  >
                    {isCrit ? <ShieldAlert className="w-4 h-4" /> : isWarn ? <AlertTriangle className="w-4 h-4" /> : <Info className="w-4 h-4" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-white">{ev.event_type}</span>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-stone-800 text-stone-300">
                        {ev.severity || 'info'}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-400 mt-0.5 font-mono">
                      {ev.tenant_phone && `Shop: ${ev.tenant_phone} • `}
                      {ev.device_id && `Device: ${ev.device_id} • `}
                      {ev.ip_address && `IP: ${ev.ip_address}`}
                    </div>
                    {ev.details && (
                      <div className="text-[11px] text-stone-300 mt-1 font-mono bg-stone-950 px-2.5 py-1 rounded-lg border border-stone-800/80">
                        {typeof ev.details === 'string' ? ev.details : JSON.stringify(ev.details)}
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-[10px] text-stone-500 font-mono whitespace-nowrap">
                  {ev.created_at ? new Date(ev.created_at).toLocaleString() : ''}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
