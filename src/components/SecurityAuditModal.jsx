import React, { useState, useEffect } from 'react';
import { useTenant } from '../context/TenantContext';
import { getRecentSecurityLogs, AUDIT_EVENT_TYPES } from '../utils/auditLogger';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Trash2,
  Tag,
  CreditCard,
  SlidersHorizontal,
  RefreshCw,
  Lock
} from 'lucide-react';
import { playTapSound } from '../utils/sound';

export default function SecurityAuditModal({ isOpen, onClose }) {
  const { currentTenant } = useTenant();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen) {
      loadLogs();
    }
  }, [isOpen]);

  const loadLogs = async () => {
    setLoading(true);
    const records = await getRecentSecurityLogs(currentTenant?.phone, 60);
    setLogs(records);
    setLoading(false);
  };

  if (!isOpen) return null;

  const getEventBadge = (type) => {
    switch (type) {
      case AUDIT_EVENT_TYPES.AUTH_FAILED:
        return {
          icon: <ShieldAlert className="w-3.5 h-3.5 text-red-600" />,
          label: 'AUTH_FAILED',
          amLabel: 'የይለፍ ቃል ስህተት',
          bg: 'bg-red-50 text-red-700 border-red-200'
        };
      case AUDIT_EVENT_TYPES.CART_VOIDED:
        return {
          icon: <Trash2 className="w-3.5 h-3.5 text-orange-600" />,
          label: 'CART_VOIDED',
          amLabel: 'የጋሪ ሽያጭ መሰረዝ',
          bg: 'bg-orange-50 text-orange-700 border-orange-200'
        };
      case AUDIT_EVENT_TYPES.PRICE_OVERRIDE_ATTEMPT:
        return {
          icon: <Tag className="w-3.5 h-3.5 text-amber-600" />,
          label: 'PRICE_OVERRIDE',
          amLabel: 'የዋጋ ቅናሽ ሙከራ',
          bg: 'bg-amber-50 text-amber-800 border-amber-200'
        };
      case AUDIT_EVENT_TYPES.CREDIT_ISSUE_ATTEMPT:
        return {
          icon: <CreditCard className="w-3.5 h-3.5 text-purple-600" />,
          label: 'CREDIT_ISSUE',
          amLabel: 'የብድር ሽያጭ ቁጥጥር',
          bg: 'bg-purple-50 text-purple-800 border-purple-200'
        };
      case AUDIT_EVENT_TYPES.STOCK_ADJUST_ATTEMPT:
        return {
          icon: <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />,
          label: 'STOCK_ADJUST',
          amLabel: 'የዕቃ ብዛት ማስተካከያ',
          bg: 'bg-blue-50 text-blue-800 border-blue-200'
        };
      default:
        return {
          icon: <ShieldCheck className="w-3.5 h-3.5 text-stone-600" />,
          label: type || 'EVENT',
          amLabel: 'የደህንነት ክስተት',
          bg: 'bg-stone-50 text-stone-700 border-stone-200'
        };
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[90vh] border border-stone-200">
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-stone-900 text-white flex items-center justify-center font-bold shadow-xs">
              <Lock className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm sm:text-base">
                Security & Activity Audit Trail
              </h2>
              <p className="text-[11px] text-stone-500 font-medium">
                የደህንነትና የሰራተኛ ቁጥጥር ኦዲት መዝገብ (Anti-Fraud Log)
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                loadLogs();
              }}
              className="w-8 h-8 rounded-full bg-stone-200/80 hover:bg-stone-300 text-stone-700 flex items-center justify-center transition active-press"
              title="Refresh Logs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-stone-200/80 hover:bg-stone-300 text-stone-700 flex items-center justify-center transition active-press"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Guarantees Note */}
        <div className="px-5 py-2.5 bg-stone-900 text-stone-300 text-[11px] flex items-center space-x-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <p className="leading-tight">
            <strong>Immutable Record:</strong> All events are permanently sealed in local storage and synced silently when online. Records cannot be edited or deleted.
          </p>
        </div>

        {/* Log Entries List */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          {loading ? (
            <div className="py-12 text-center text-stone-400 space-y-2">
              <RefreshCw className="w-6 h-6 mx-auto animate-spin text-stone-400" />
              <p className="text-xs">Loading encrypted audit trail...</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="py-12 text-center text-stone-400 space-y-2">
              <ShieldCheck className="w-12 h-12 mx-auto text-emerald-500/40" />
              <p className="text-sm font-bold text-stone-700">No Security Incidents</p>
              <p className="text-xs text-stone-500 max-w-xs mx-auto">
                No unauthorized price modifications, PIN failures, or voided cart attempts detected yet.
              </p>
            </div>
          ) : (
            logs.map((log) => {
              const badge = getEventBadge(log.event_type);
              const dateObj = new Date(log.timestamp);
              const formattedTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              const formattedDate = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' });

              return (
                <div
                  key={log.id}
                  className="p-3 bg-stone-50 rounded-2xl border border-stone-200/80 space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5">
                      <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-black border ${badge.bg}`}>
                        {badge.icon}
                        <span>{badge.label}</span>
                      </span>
                      <span className="text-[10px] text-stone-500 font-semibold">
                        ({badge.amLabel})
                      </span>
                    </div>

                    <div className="text-right text-[10px] text-stone-400 font-mono flex items-center space-x-1">
                      <Clock className="w-3 h-3 text-stone-400" />
                      <span>{formattedDate} {formattedTime}</span>
                    </div>
                  </div>

                  {/* Details */}
                  {log.details && (
                    <div className="text-xs text-stone-700 leading-relaxed font-medium bg-white p-2 rounded-xl border border-stone-100">
                      {log.details.action && (
                        <div>Action: <strong>{log.details.action}</strong></div>
                      )}
                      {log.details.customerName && (
                        <div>Customer: <strong>{log.details.customerName}</strong></div>
                      )}
                      {log.details.remainingDebt !== undefined && (
                        <div>Credit Amount: <strong className="text-amber-700">{log.details.remainingDebt} ETB</strong></div>
                      )}
                      {log.details.totalAmount !== undefined && (
                        <div>Cart Value: <strong>{log.details.totalAmount} ETB</strong></div>
                      )}
                      {log.details.productName && (
                        <div>Item: <strong>{log.details.productName}</strong> (Size {log.details.size})</div>
                      )}
                      {log.details.reason && (
                        <div className="text-[11px] text-stone-500 mt-0.5">Note: {log.details.reason}</div>
                      )}
                      {log.details.attempt && (
                        <div className="text-[11px] text-red-600 font-semibold">{log.details.attempt}</div>
                      )}
                    </div>
                  )}

                  {/* Items summary */}
                  {Array.isArray(log.items) && log.items.length > 0 && (
                    <div className="text-[10px] text-stone-500 truncate">
                      Items involved: {log.items.map((it) => `${it.name} (×${it.quantity})`).join(', ')}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pt-1.5 border-t border-stone-200/60 text-[9px] text-stone-500 font-mono">
                    <span className="font-semibold text-stone-700">
                      🏪 {log.shop_name || currentTenant?.shopName || 'Bole Kids Corner'} &bull; 👤 {log.cashier_name || log.cashier_id}
                    </span>
                    <span className="text-stone-400">
                      {log.device_fingerprint ? `Device: ${log.device_fingerprint.slice(0, 10)}...` : `ID: ${log.id}`}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
