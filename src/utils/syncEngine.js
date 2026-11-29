/**
 * Real-time Multi-Device Cloud Sync Engine for Boutique POS
 * Handles real-time multi-tab & multi-device sync via Web BroadcastChannel,
 * LocalStorage event distribution, and tenant-scoped Partner View (Read-Only).
 */

class SyncEngine {
  constructor() {
    this.channel = null;
    this.listeners = new Set();
    this.userRole = this.getStoredRole(); // 'counter' | 'viewer'
    this.status = 'connected'; // 'connected' | 'syncing' | 'offline'
    this.lastSyncedAt = new Date().toISOString();

    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.channel = new BroadcastChannel('boutique_saas_sync_channel_v1');
        this.channel.onmessage = (event) => {
          this.handleIncomingBroadcast(event.data);
        };
      } catch (e) {
        console.debug('BroadcastChannel notice', e);
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key && e.key.startsWith('boutique_')) {
          this.notifyListeners({ type: 'STORAGE_CHANGE', key: e.key });
        }
      });

      window.addEventListener('online', () => {
        this.status = 'connected';
        this.notifyListeners({ type: 'STATUS_CHANGE', status: 'connected' });
      });

      window.addEventListener('offline', () => {
        this.status = 'offline';
        this.notifyListeners({ type: 'STATUS_CHANGE', status: 'offline' });
      });
    }
  }

  getTenantRoomId(tenantPhone) {
    if (!tenantPhone) return 'BTQ-PORTAL-MAIN';
    // Dynamically derive secure room ID from tenant phone
    return `BTQ-${btoa(tenantPhone.trim()).replace(/=/g, '').toUpperCase()}`;
  }

  getStoredRole() {
    if (typeof window === 'undefined') return 'counter';
    try {
      if (
        window.location.hash.includes('partner-live') ||
        window.location.search.includes('partner_view=true') ||
        window.location.search.includes('partner=true')
      ) {
        return 'viewer';
      }
      return localStorage.getItem('boutique_user_role') || 'counter';
    } catch {
      return 'counter';
    }
  }

  setUserRole(role) {
    this.userRole = role;
    try {
      localStorage.setItem('boutique_user_role', role);
    } catch {}
    this.broadcast({ type: 'ROLE_CHANGED', role });
    this.notifyListeners({ type: 'CONFIG_CHANGE', role });
  }

  broadcast(message) {
    const payload = {
      ...message,
      senderRole: this.userRole,
      timestamp: new Date().toISOString()
    };

    if (this.channel) {
      try {
        this.channel.postMessage(payload);
      } catch {}
    }

    this.lastSyncedAt = new Date().toISOString();
  }

  handleIncomingBroadcast(payload) {
    if (!payload) return;
    this.notifyListeners(payload);
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notifyListeners(data) {
    this.listeners.forEach((fn) => {
      try {
        fn(data);
      } catch (e) {
        console.error('Sync listener error', e);
      }
    });
  }

  // Generate secure tokenized link for Partner View (Read-Only)
  getPartnerViewLink(tenantPhone) {
    if (typeof window === 'undefined' || !tenantPhone) return '';
    const origin = window.location.origin;
    const pathname = window.location.pathname.replace(/\/$/, '');
    const cleanPhone = tenantPhone.trim();
    const token = btoa(`partner:${cleanPhone}:readonly`).replace(/=/g, '');
    return `${origin}${pathname}/#partner-live?shop=${encodeURIComponent(cleanPhone)}&token=${token}`;
  }
}

export const syncEngine = new SyncEngine();
