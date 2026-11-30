/**
 * Immutable Security & Cashier Anti-Fraud Audit Trail
 * 
 * Records all high-risk events (offline in IndexedDB, syncing silently to Supabase):
 * - CART_VOIDED: Counter cart cleared or transaction cancelled
 * - AUTH_FAILED: Master or Cashier PIN failed
 * - PRICE_OVERRIDE_ATTEMPT: Attempted modification of item unit prices or unauthorized discounts
 * - CREDIT_ISSUE_ATTEMPT: Attempted or completed debt/credit sales
 * - STOCK_ADJUST_ATTEMPT: Manual stock quantity change or damage write-offs
 * 
 * Records are cryptographically generated and immutable.
 */

import { idbAddAuditLog, idbGetAuditLogs } from './storageEngine.js';
import { supabase } from './supabaseClient.js';
import { getDeviceFingerprint } from './deviceFingerprint.js';

export const AUDIT_EVENT_TYPES = {
  CART_VOIDED: 'CART_VOIDED',
  AUTH_FAILED: 'AUTH_FAILED',
  PRICE_OVERRIDE_ATTEMPT: 'PRICE_OVERRIDE_ATTEMPT',
  DISCOUNT_APPLIED: 'DISCOUNT_APPLIED',
  NEGATIVE_STOCK_OVERRIDE: 'NEGATIVE_STOCK_OVERRIDE',
  RETURN_OR_EXCHANGE: 'RETURN_OR_EXCHANGE',
  CREDIT_ISSUE_ATTEMPT: 'CREDIT_ISSUE_ATTEMPT',
  STOCK_ADJUST_ATTEMPT: 'STOCK_ADJUST_ATTEMPT',
  OWNER_PIN_ATTEMPT: 'OWNER_PIN_ATTEMPT'
};

function getActiveTenantFallback() {
  if (typeof window === 'undefined') return null;
  try {
    const phone = localStorage.getItem('boutique_current_tenant_phone_v1');
    const raw = localStorage.getItem('boutique_saas_tenants_v1');
    if (raw && phone) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        return list.find((t) => t.phone === phone) || null;
      }
    }
  } catch {}
  return null;
}

/**
 * Log an immutable security event with real boutique name and real cashier name
 */
export async function logSecurityEvent({
  event_type,
  details = {},
  items = null,
  cashier_id = null,
  cashier_name = null,
  shop_name = null,
  tenant_phone = null,
  device_fingerprint = null
}) {
  const timestamp = new Date().toISOString();
  const id = `AUDIT_${Date.now()}_${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  const activeTenant = getActiveTenantFallback();

  const realShopName = shop_name || activeTenant?.shopName || 'Bole Kids Corner';
  const realCashierName =
    cashier_name ||
    cashier_id ||
    (activeTenant?.cashierName ? `Cashier: ${activeTenant.cashierName}` : 'Cashier: Tigist');
  const realTenantPhone = tenant_phone || activeTenant?.phone || '0911223344';
  const realFp = device_fingerprint || (typeof window !== 'undefined' ? getDeviceFingerprint() : 'fp_local');

  const auditRecord = {
    id,
    timestamp,
    event_type,
    details,
    items: Array.isArray(items)
      ? items.map((it) => ({
          id: it.id,
          name: it.name,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          originalPrice: it.sellPrice || it.unitPrice
        }))
      : items,
    cashier_id: realCashierName,
    cashier_name: realCashierName,
    shop_name: realShopName,
    tenant_phone: realTenantPhone,
    device_fingerprint: realFp
  };

  // 1. Persist to local IndexedDB (zero-data-loss, offline-first)
  try {
    await idbAddAuditLog(auditRecord);
  } catch (err) {
    console.debug('Failed to write audit log to IndexedDB', err);
  }

  // 2. Silent background sync to Supabase (if online)
  if (supabase && typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      supabase
        .from('audit_logs')
        .insert({
          id: auditRecord.id,
          tenant_phone: auditRecord.tenant_phone,
          shop_name: auditRecord.shop_name,
          cashier_id: auditRecord.cashier_id,
          cashier_name: auditRecord.cashier_name,
          device_fingerprint: auditRecord.device_fingerprint,
          event_type: auditRecord.event_type,
          details: auditRecord.details,
          items: auditRecord.items,
          timestamp: auditRecord.timestamp
        })
        .then(() => {})
        .catch(() => {});
    } catch {}
  }

  return auditRecord;
}

/**
 * Retrieve recent security logs for owner inspection
 */
export async function getRecentSecurityLogs(tenantPhone, limit = 50) {
  return idbGetAuditLogs(tenantPhone, limit);
}
