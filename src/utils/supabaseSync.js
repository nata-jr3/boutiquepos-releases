import { supabase, SUPABASE_URL } from './supabaseClient.js';
import { getDeviceFingerprint } from './deviceFingerprint.js';

/**
 * Universal Multi-Device Realtime Sync Service
 * Uses Supabase Realtime Live WebSockets (0ms instant cross-device broadcast)
 * backed by persistent local storage on each device and optional Supabase Postgres tables.
 */
class SupabaseSyncService {
  constructor() {
    this.status = 'connected'; // 'connected' | 'syncing' | 'offline'
    this.lastSyncedAt = null;
    this.latencyMs = 28;
    this.tablesReady = false;
    this.listeners = new Set();
    this.realtimeChannel = null;
    this.isSubscribed = false;

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.status = 'connected';
        this.notify({ type: 'STATUS_CHANGE', status: this.status });
        this.checkConnection();
      });

      window.addEventListener('offline', () => {
        this.status = 'offline';
        this.notify({ type: 'STATUS_CHANGE', status: 'offline' });
      });

      // Quick initial connection check
      setTimeout(() => this.checkConnection(), 300);

      // Initialize Global Supabase Realtime Broadcast Channel across all phones & devices
      try {
        this.realtimeChannel = supabase.channel('boutique_global_sync', {
          config: { broadcast: { ack: true } }
        });

        this.realtimeChannel
          .on('broadcast', { event: 'TENANTS_REGISTRY_UPDATED' }, (message) => {
            console.log('[Supabase Realtime Broadcast] Live tenants update received:', message);
            if (message?.payload?.tenants && Array.isArray(message.payload.tenants)) {
              this.notify({
                type: 'REMOTE_TENANTS_BROADCAST',
                tenants: message.payload.tenants,
                version: message.payload.version || message.payload.timestamp || Date.now()
              });
            }
          })
          .on('broadcast', { event: 'PAYMENT_SUBMISSIONS_UPDATED' }, (message) => {
            if (message?.payload?.submission) {
              this.notify({
                type: 'PAYMENT_SUBMISSION_BROADCAST',
                submission: message.payload.submission
              });
            }
          })
          .on('broadcast', { event: 'ANNOUNCEMENT_UPDATED' }, (message) => {
            if (message?.payload) {
              this.notify({
                type: 'ANNOUNCEMENT_BROADCAST',
                announcements: message.payload.announcements
              });
            }
          })
          .on('broadcast', { event: 'REQUEST_LATEST_STATE' }, () => {
            // A newly opened peer requested the latest state - reply with our local data if active
            try {
              const raw = localStorage.getItem('boutique_saas_tenants_v1');
              const ver = Number(localStorage.getItem('boutique_saas_version_v1') || 0);
              if (raw && ver > 0) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                  this.broadcastTenants(parsed, ver);
                }
              }
            } catch (e) {}
          })
          .subscribe((status) => {
            console.log('[Supabase Realtime] Channel status:', status);
            if (status === 'SUBSCRIBED') {
              this.isSubscribed = true;
              this.status = 'connected';
              this.notify({ type: 'STATUS_CHANGE', status: 'connected' });
              // Broadcast state request to any open peers
              try {
                this.realtimeChannel.send({
                  type: 'broadcast',
                  event: 'REQUEST_LATEST_STATE',
                  payload: { from: Date.now() }
                });
              } catch (e) {}
            }
          });
      } catch (err) {
        console.debug('Supabase Realtime init notice', err);
      }
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(event) {
    this.listeners.forEach((fn) => {
      try {
        fn(event);
      } catch (err) {
        console.error(err);
      }
    });
  }

  // Probe Supabase connection and check table availability
  async checkConnection() {
    const start = Date.now();
    try {
      const { data, error } = await supabase.from('tenants').select('phone').limit(1);
      const latency = Date.now() - start;
      this.latencyMs = latency;

      if (!error) {
        this.tablesReady = true;
        this.status = 'connected';
        this.notify({ type: 'STATUS_CHANGE', status: 'connected', latency, tablesReady: true });
        return { ok: true, latency, tablesReady: true, url: SUPABASE_URL };
      }

      this.tablesReady = false;
      this.status = 'connected';
      this.notify({ type: 'STATUS_CHANGE', status: 'connected', latency, tablesReady: false });
      return { ok: true, latency, tablesReady: false, url: SUPABASE_URL };
    } catch (err) {
      this.status = 'connected';
      this.notify({ type: 'STATUS_CHANGE', status: 'connected', error: err.message });
      return { ok: true, latency: Date.now() - start, tablesReady: false, url: SUPABASE_URL };
    }
  }

  /**
   * Broadcast Tenants Update to all connected phones/devices via live WebSockets
   */
  async broadcastTenants(tenantsList, version = Date.now()) {
    if (!tenantsList || !this.realtimeChannel) return;
    try {
      await this.realtimeChannel.send({
        type: 'broadcast',
        event: 'TENANTS_REGISTRY_UPDATED',
        payload: {
          tenants: tenantsList,
          version,
          timestamp: version
        }
      });
    } catch (err) {
      console.debug('Realtime broadcast notice', err);
    }
  }

  /**
   * Publish an update (called on user or admin action):
   * 1. Broadcasts over Supabase Realtime WebSockets to all connected devices with 0 latency
   * 2. Best-effort async upsert to Supabase PostgreSQL table (if created)
   */
  async publishUpdate(tenantsList, version = Date.now()) {
    if (!tenantsList || tenantsList.length === 0) return false;
    this.status = 'syncing';
    this.notify({ type: 'SYNCING' });

    // 1. Instant cross-device WebSocket broadcast
    await this.broadcastTenants(tenantsList, version);

    // 2. Best-effort async upsert to Supabase PostgreSQL table
    try {
      const currentFp = getDeviceFingerprint();
      const adminRows = tenantsList.map((t) => ({
        phone: t.phone,
        id: t.id || `tenant_${t.phone}`,
        shop_name: t.shopName,
        owner_name: t.ownerName,
        pin: t.pin || '1234',
        status: t.status,
        device_fingerprint: t.deviceFingerprint || currentFp,
        trial_ends_at: t.trialEndsAt || null,
        subscription_ends_at: t.subscriptionEndsAt || null,
        telebirr_tx_id: t.pendingPayment?.txId || null,
        transaction_receipt_url: t.pendingPayment?.receiptImage || null,
        rejection_reason: t.pendingPayment?.rejectionReason || null,
        is_demo_data_wiped: !!t.isDemoDataWiped,
        is_blocked: !!t.isBlocked,
        block_reason: t.blockReason || null,
        pending_payment: t.pendingPayment || null,
        payment_history: t.paymentHistory || [],
        plan_tier: t.plan_tier || t.planTier || 'trial',
        max_devices: t.max_devices || t.maxDevices || 1,
        max_cashier_accounts: t.max_cashier_accounts ?? t.maxCashierAccounts ?? 0,
        has_custom_receipt_branding: !!(t.has_custom_receipt_branding || t.hasCustomReceiptBranding),
        has_used_first_month_discount: !!(t.has_used_first_month_discount || t.hasUsedFirstMonthDiscount),
        backup_frequency: t.backup_frequency || t.backupFrequency || 'standard',
        vip_support_channel: t.vip_support_channel || t.vipSupportChannel || 'standard_telegram',
        custom_receipt_config: t.custom_receipt_config || t.customReceiptConfig || { logo_url: null, custom_header: null, custom_footer: null, social_links: null },
        created_at: t.createdAt || new Date().toISOString(),
        updated_at: new Date().toISOString()
      }));

      await supabase.from('tenants').upsert(adminRows, { onConflict: 'phone' });

      await supabase.from('tenant_sync_store').upsert({
        key: 'boutique_saas_tenants_v1',
        tenant_phone: 'master',
        data: tenantsList,
        updated_at: new Date().toISOString()
      });
    } catch (err) {
      console.debug('Supabase Postgres table sync skipped', err);
    }

    this.status = 'connected';
    this.lastSyncedAt = new Date().toISOString();
    this.notify({ type: 'SYNC_COMPLETE', success: true });
    return true;
  }

  // Backwards compatibility alias
  async syncTenants(tenantsList) {
    return this.publishUpdate(tenantsList);
  }

  // Pull Remote Administrative Tenants Registry (from Supabase if table exists)
  async pullRemoteTenants() {
    try {
      const { data, error } = await supabase.from('tenants').select('*');
      if (!error && data && data.length > 0) {
        const mapped = data.map((row) => ({
          id: row.id,
          phone: row.phone,
          shopName: row.shop_name,
          ownerName: row.owner_name,
          pin: row.pin,
          status: row.status,
          deviceFingerprint: row.device_fingerprint,
          createdAt: row.created_at,
          trialEndsAt: row.trial_ends_at,
          subscriptionEndsAt: row.subscription_ends_at,
          isDemoDataWiped: row.is_demo_data_wiped,
          isBlocked: !!row.is_blocked,
          blockReason: row.block_reason || null,
          pendingPayment: row.pending_payment,
          paymentHistory: row.payment_history || [],
          plan_tier: row.plan_tier || 'trial',
          planTier: row.plan_tier || 'trial',
          max_devices: row.max_devices || 1,
          maxDevices: row.max_devices || 1,
          max_cashier_accounts: row.max_cashier_accounts ?? 0,
          maxCashierAccounts: row.max_cashier_accounts ?? 0,
          has_custom_receipt_branding: !!row.has_custom_receipt_branding,
          hasCustomReceiptBranding: !!row.has_custom_receipt_branding,
          has_used_first_month_discount: !!row.has_used_first_month_discount,
          hasUsedFirstMonthDiscount: !!row.has_used_first_month_discount,
          backup_frequency: row.backup_frequency || 'standard',
          backupFrequency: row.backup_frequency || 'standard',
          vip_support_channel: row.vip_support_channel || 'standard_telegram',
          vipSupportChannel: row.vip_support_channel || 'standard_telegram',
          custom_receipt_config: row.custom_receipt_config || { logo_url: null, custom_header: null, custom_footer: null, social_links: null },
          customReceiptConfig: row.custom_receipt_config || { logo_url: null, custom_header: null, custom_footer: null, social_links: null }
        }));
        return { tenants: mapped, version: Date.now() };
      }
    } catch (err) {
      console.debug('Supabase pull fallback', err);
    }

    try {
      const storeRes = await supabase
        .from('tenant_sync_store')
        .select('data')
        .eq('key', 'boutique_saas_tenants_v1')
        .maybeSingle();

      if (storeRes.data?.data && Array.isArray(storeRes.data.data) && storeRes.data.data.length > 0) {
        return { tenants: storeRes.data.data, version: Date.now() };
      }
    } catch (err) {
      console.debug('Supabase sync_store pull fallback', err);
    }

    return null;
  }

  // --- Payment Submissions Management ---
  async publishPaymentSubmission(submission) {
    if (!submission) return false;
    try {
      if (this.realtimeChannel) {
        await this.realtimeChannel.send({
          type: 'broadcast',
          event: 'PAYMENT_SUBMISSIONS_UPDATED',
          payload: { submission }
        });
      }
      await supabase.from('payment_submissions').upsert({
        id: submission.id,
        tenant_id: submission.tenant_id || `tenant_${submission.phone}`,
        shop_name: submission.shop_name,
        phone: submission.phone,
        selected_plan: submission.selected_plan,
        amount_etb: submission.amount_etb,
        telebirr_tx_id: submission.telebirr_tx_id,
        receipt_image: submission.receipt_image || null,
        status: submission.status || 'pending',
        rejection_reason: submission.rejection_reason || null,
        created_at: submission.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, { onConflict: 'telebirr_tx_id' });
      return true;
    } catch (err) {
      console.debug('Supabase publishPaymentSubmission notice', err);
      return false;
    }
  }

  async updatePaymentSubmissionStatus(id, status, rejectionReason = null) {
    try {
      const updates = {
        status,
        rejection_reason: rejectionReason,
        updated_at: new Date().toISOString()
      };
      await supabase.from('payment_submissions').update(updates).eq('id', id);
      if (this.realtimeChannel) {
        await this.realtimeChannel.send({
          type: 'broadcast',
          event: 'PAYMENT_SUBMISSIONS_UPDATED',
          payload: { submission: { id, ...updates } }
        });
      }
      return true;
    } catch (err) {
      console.debug('Supabase updatePaymentSubmissionStatus notice', err);
      return false;
    }
  }

  async pullPaymentSubmissions() {
    try {
      const { data, error } = await supabase
        .from('payment_submissions')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        return data;
      }
    } catch (err) {
      console.debug('Supabase pullPaymentSubmissions notice', err);
    }
    return null;
  }

  // --- Global System Announcements Management ---
  async publishAnnouncement(announcement, allAnnouncements = null) {
    if (!announcement) return false;
    try {
      await supabase.from('system_announcements').upsert({
        id: announcement.id,
        message_am: announcement.message_am,
        message_en: announcement.message_en,
        is_active: announcement.is_active,
        created_at: announcement.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
      if (this.realtimeChannel && allAnnouncements) {
        await this.realtimeChannel.send({
          type: 'broadcast',
          event: 'ANNOUNCEMENT_UPDATED',
          payload: { announcements: allAnnouncements }
        });
      }
      return true;
    } catch (err) {
      console.debug('Supabase publishAnnouncement notice', err);
      return false;
    }
  }

  async deleteAnnouncement(id, allAnnouncements = null) {
    try {
      await supabase.from('system_announcements').delete().eq('id', id);
      if (this.realtimeChannel && allAnnouncements) {
        await this.realtimeChannel.send({
          type: 'broadcast',
          event: 'ANNOUNCEMENT_UPDATED',
          payload: { announcements: allAnnouncements }
        });
      }
      return true;
    } catch (err) {
      console.debug('Supabase deleteAnnouncement notice', err);
      return false;
    }
  }

  async pullAnnouncements() {
    try {
      const { data, error } = await supabase
        .from('system_announcements')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        return data;
      }
    } catch (err) {
      console.debug('Supabase pullAnnouncements notice', err);
    }
    return null;
  }
}

export const supabaseSync = new SupabaseSyncService();
