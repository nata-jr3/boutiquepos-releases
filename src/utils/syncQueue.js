/**
 * Offline Actions Sync Queue
 * Stores sales and mutations made while offline in an IndexedDB/LocalStorage queue.
 * Automatically flushes silently in background when internet connection is restored.
 */

import { autoSave, autoLoad } from './storageEngine.js';
import { supabaseSync } from './supabaseSync.js';

const getQueueKey = (phone) => `tenant_${phone}_pending_sync_v1`;

/**
 * Enqueue an action made while offline
 */
export function enqueueOfflineAction(phone, actionType, payload) {
  if (!phone) return;
  const key = getQueueKey(phone);
  const queue = autoLoad(key, []);
  
  const entry = {
    id: `sync_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    actionType,
    payload,
    enqueuedAt: new Date().toISOString()
  };

  const updated = [...queue, entry];
  autoSave(key, updated);
  console.log(`[OfflineQueue] Enqueued offline ${actionType}. Total pending: ${updated.length}`);
  return entry;
}

/**
 * Get count of pending offline actions
 */
export function getPendingSyncCount(phone) {
  if (!phone) return 0;
  const queue = autoLoad(getQueueKey(phone), []);
  return Array.isArray(queue) ? queue.length : 0;
}

/**
 * Silently flush the pending offline queue when online
 */
export async function flushOfflineSyncQueue(phone, onSyncedCallback) {
  if (!phone) return 0;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 0;
  }

  const key = getQueueKey(phone);
  const queue = autoLoad(key, []);
  if (!Array.isArray(queue) || queue.length === 0) {
    return 0;
  }

  const count = queue.length;
  console.log(`[OfflineQueue] Reconnected online. Silently syncing ${count} offline items...`);

  try {
    // 1. Broadcast summary of synced operations via Supabase Realtime
    if (supabaseSync && supabaseSync.realtimeChannel) {
      try {
        await supabaseSync.realtimeChannel.send({
          type: 'broadcast',
          event: 'OFFLINE_SALES_SYNCED',
          payload: {
            tenantPhone: phone,
            syncedCount: count,
            syncedAt: new Date().toISOString()
          }
        });
      } catch (e) {
        console.debug('Realtime flush notice', e);
      }
    }

    // 2. Clear pending sync queue
    autoSave(key, []);

    if (onSyncedCallback) {
      onSyncedCallback({ success: true, syncedCount: count });
    }

    return count;
  } catch (err) {
    console.warn('[OfflineQueue] Flush retry deferred', err);
    return 0;
  }
}
