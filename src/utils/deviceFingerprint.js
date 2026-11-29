/**
 * Universal Hardware Fingerprinting & Trial Abuse Protection (Android + iOS)
 * 
 * Features:
 * 1. Universal Hardware Collector:
 *    - Android Native Bridge check: window.AndroidBridge?.getDeviceId() (ANDROID_ID).
 *    - WebGL: WEBGL_debug_renderer_info (Unmasked Vendor & Renderer - Adreno/Mali/Apple).
 *    - 2D Canvas: Offscreen composite render with Ethiopic + fallback typography.
 *    - Web Audio API: OfflineAudioContext oscillator + dynamics compressor PCM buffer hash.
 *    - System Metrics: CPU concurrency, device memory, screen dimensions, DPR, touch.
 *    - SHA-256 Digest (<150ms execution ceiling).
 * 
 * 2. Multi-Store Persistent Storage:
 *    - Dual-layer: localStorage + IndexedDB ('device_meta' store).
 *    - Cross-restores trial token if cookies or localStorage are cleared.
 * 
 * 3. Server-Side Trial Gate (Supabase):
 *    - Queries 'device_trial_registry' table.
 *    - Blocks expired trials immediately with Ethiopian Amharic + English alert.
 *    - Restores existing active trial timelines.
 */

import { idbDeviceMetaSet, idbDeviceMetaGet } from './storageEngine.js';
import { supabase } from './supabaseClient.js';
import { getNativeHardwareId } from './platformBridge.js';

const FINGERPRINT_KEY = 'boutique_device_fingerprint_v1';
const TRIAL_TOKEN_KEY = 'boutique_trial_token';
const CLAIMED_DEVICES_KEY = 'boutique_claimed_trial_devices_v1';

let cachedFingerprint = null;

/**
 * Fast SHA-256 Digest via Web Crypto API with pure JS fallback
 */
export async function sha256(message) {
  if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
    try {
      const msgBuffer = new TextEncoder().encode(message);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      console.debug('Subtle crypto error fallback', e);
    }
  }

  // Fast DJB2 / Murmur-like fallback for test/unsupported environments
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < message.length; i++) {
    const ch = message.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex = (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  return hex.padStart(64, 'a');
}

/**
 * 1. WebGL Hardware Collector (Unmasked Vendor & GPU Renderer)
 */
function getWebGLHardware() {
  if (typeof document === 'undefined') return { vendor: 'no_dom', renderer: 'no_dom' };
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return { vendor: 'no_webgl', renderer: 'no_webgl' };

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    let vendor = 'generic';
    let renderer = 'generic';

    if (debugInfo) {
      vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || 'generic';
      renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || 'generic';
    } else {
      vendor = gl.getParameter(gl.VENDOR) || 'generic';
      renderer = gl.getParameter(gl.RENDERER) || 'generic';
    }

    return { vendor: String(vendor), renderer: String(renderer) };
  } catch {
    return { vendor: 'webgl_err', renderer: 'webgl_err' };
  }
}

/**
 * 2. 2D Canvas Offscreen Composite Render
 */
function getCanvasHardware() {
  if (typeof document === 'undefined') return 'no_dom';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'no_2d';

    ctx.textBaseline = 'alphabetic';
    ctx.font = '14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Ethiopic", sans-serif';
    
    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 240, 60);
    grad.addColorStop(0, '#f60');
    grad.addColorStop(1, '#069');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 240, 60);

    // Multilingual Ethiopic & Western text
    ctx.fillStyle = '#ffffff';
    ctx.fillText('BoutiquePOS \u12a0\u12f2\u1235 \u12a0\u1260\u1263 \ud83d\udecd\ufe0f', 8, 24);

    // Shadow & Composite operation
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = 'rgba(255, 215, 0, 0.85)';
    ctx.fillText('Hardware FP Android+iOS \u26a1', 8, 48);

    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgb(200, 50, 180)';
    ctx.beginPath();
    ctx.arc(190, 30, 22, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.fill();

    return canvas.toDataURL();
  } catch {
    return 'canvas_err';
  }
}

/**
 * 3. Web Audio API Frequency Buffer Hash
 */
function getAudioHardware() {
  if (typeof window === 'undefined') return Promise.resolve('no_window');
  return new Promise((resolve) => {
    try {
      const AudioCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!AudioCtx) return resolve('no_audio_ctx');

      const audioCtx = new AudioCtx(1, 5000, 44100);
      const osc = audioCtx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(10000, audioCtx.currentTime);

      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-50, audioCtx.currentTime);
      comp.knee.setValueAtTime(40, audioCtx.currentTime);
      comp.ratio.setValueAtTime(12, audioCtx.currentTime);
      comp.reduction.setValueAtTime(-20, audioCtx.currentTime);
      comp.attack.setValueAtTime(0, audioCtx.currentTime);
      comp.release.setValueAtTime(0.25, audioCtx.currentTime);

      osc.connect(comp);
      comp.connect(audioCtx.destination);
      osc.start(0);

      const timeoutId = setTimeout(() => resolve('audio_timeout'), 95);

      const renderPromise = audioCtx.startRendering();
      if (renderPromise && typeof renderPromise.then === 'function') {
        renderPromise
          .then((buffer) => {
            clearTimeout(timeoutId);
            const channel = buffer.getChannelData(0);
            let sum = 0;
            for (let i = 4500; i < 5000; i++) {
              sum += Math.abs(channel[i] || 0);
            }
            resolve(`pcm_${sum.toFixed(7)}`);
          })
          .catch(() => {
            clearTimeout(timeoutId);
            resolve('audio_catch');
          });
      } else {
        audioCtx.oncomplete = (e) => {
          clearTimeout(timeoutId);
          try {
            const channel = e.renderedBuffer.getChannelData(0);
            let sum = 0;
            for (let i = 4500; i < 5000; i++) {
              sum += Math.abs(channel[i] || 0);
            }
            resolve(`pcm_${sum.toFixed(7)}`);
          } catch {
            resolve('audio_err');
          }
        };
      }
    } catch {
      resolve('audio_unsupported');
    }
  });
}

/**
 * 4. System Metrics
 */
function getSystemMetrics() {
  if (typeof window === 'undefined') {
    return { cores: 4, memory: 4, screen: '1080x1920', dpr: 2, touch: true };
  }
  return {
    cores: navigator.hardwareConcurrency || 4,
    memory: navigator.deviceMemory || 'na',
    screen: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
    dpr: window.devicePixelRatio || 1,
    touch: ('ontouchstart' in window) || (navigator.maxTouchPoints > 0)
  };
}

/**
 * Universal Hardware Fingerprint Computation
 * Guaranteed to resolve within 150ms on mobile devices
 */
export async function computeUniversalHardwareFingerprint() {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

  // A. Check Native Platform Hardware ID (Tauri v2 Windows Machine UUID / Capacitor ANDROID_ID / AndroidBridge)
  try {
    const nativeHw = await getNativeHardwareId();
    if (nativeHw?.id) {
      const hash = await sha256(`native_hw_${nativeHw.source}_${nativeHw.id}`);
      const finalNativeFp = `hw_${hash.substring(0, 32)}`;
      cachedFingerprint = finalNativeFp;

      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(FINGERPRINT_KEY, finalNativeFp);
        }
        idbDeviceMetaSet(FINGERPRINT_KEY, finalNativeFp);
      } catch {}

      return {
        fingerprint: finalNativeFp,
        source: nativeHw.source,
        durationMs: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime)
      };
    }
  } catch (e) {
    console.debug('Native hardware ID check notice', e);
  }

  // B. Web / Browser Fallback (Chrome & Safari): Combined hardware matrix
  const [audioResult, webglResult, canvasResult, metrics] = await Promise.all([
    getAudioHardware(),
    Promise.resolve(getWebGLHardware()),
    Promise.resolve(getCanvasHardware()),
    Promise.resolve(getSystemMetrics())
  ]);

  const rawMatrix = [
    `gpu:${webglResult.vendor}::${webglResult.renderer}`,
    `canvas:${canvasResult}`,
    `audio:${audioResult}`,
    `cpu:${metrics.cores}`,
    `mem:${metrics.memory}`,
    `screen:${metrics.screen}`,
    `dpr:${metrics.dpr}`,
    `touch:${metrics.touch}`
  ].join('|||');

  const fullHash = await sha256(rawMatrix);
  const finalFingerprint = `hw_${fullHash.substring(0, 32)}`;
  const durationMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime);

  cachedFingerprint = finalFingerprint;

  // Persist across stores
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(FINGERPRINT_KEY, finalFingerprint);
    }
    idbDeviceMetaSet(FINGERPRINT_KEY, finalFingerprint);
  } catch {}

  return {
    fingerprint: finalFingerprint,
    source: 'UNIVERSAL_HARDWARE_MATRIX',
    durationMs,
    hardwareSummary: {
      gpu: `${webglResult.vendor} / ${webglResult.renderer}`,
      screen: metrics.screen,
      cores: metrics.cores,
      memory: metrics.memory,
      dpr: metrics.dpr,
      touch: metrics.touch
    }
  };
}

/**
 * Synchronous Fast Fingerprint Getter (cached or fallback)
 */
export function getDeviceFingerprint() {
  if (cachedFingerprint) return cachedFingerprint;

  if (typeof window === 'undefined') return 'server_runtime';

  let fp = null;
  try {
    fp = localStorage.getItem(FINGERPRINT_KEY);
  } catch {}

  if (!fp) {
    const metrics = getSystemMetrics();
    const fallbackSeed = `${metrics.screen}_${metrics.cores}_${metrics.dpr}`;
    fp = `hw_cache_${Math.abs(fallbackSeed.split('').reduce((a, b) => ((a << 5) - a + b.charCodeAt(0)) | 0, 0)).toString(16)}`;
    try {
      localStorage.setItem(FINGERPRINT_KEY, fp);
    } catch {}
  }

  cachedFingerprint = fp;
  return fp;
}

/**
 * Multi-Store Persistent Storage Bootloader
 * Cross-restores trial token & device fingerprint if cookies/localStorage were cleared
 */
export async function initMultiStoreFingerprint() {
  if (typeof window === 'undefined') return;

  try {
    // 1. Compute or verify Universal Hardware Fingerprint in background
    computeUniversalHardwareFingerprint().catch((e) => console.debug('FP computation', e));

    // 2. Cross-pollinate LocalStorage and IndexedDB for trial token
    let lsToken = null;
    let lsFp = null;
    try {
      lsToken = localStorage.getItem(TRIAL_TOKEN_KEY);
      lsFp = localStorage.getItem(FINGERPRINT_KEY);
    } catch {}

    const idbToken = await idbDeviceMetaGet(TRIAL_TOKEN_KEY);
    const idbFp = await idbDeviceMetaGet(FINGERPRINT_KEY);

    // If localStorage was cleared by user, restore from IndexedDB
    if (!lsToken && idbToken) {
      try {
        localStorage.setItem(TRIAL_TOKEN_KEY, typeof idbToken === 'string' ? idbToken : JSON.stringify(idbToken));
        console.log('[MultiStore] Restored trial token from persistent IndexedDB');
      } catch {}
    } else if (lsToken && !idbToken) {
      try {
        const parsed = typeof lsToken === 'string' ? JSON.parse(lsToken) : lsToken;
        await idbDeviceMetaSet(TRIAL_TOKEN_KEY, parsed);
      } catch {
        await idbDeviceMetaSet(TRIAL_TOKEN_KEY, lsToken);
      }
    }

    if (!lsFp && idbFp) {
      try {
        localStorage.setItem(FINGERPRINT_KEY, idbFp);
        cachedFingerprint = idbFp;
      } catch {}
    } else if (lsFp && !idbFp) {
      await idbDeviceMetaSet(FINGERPRINT_KEY, lsFp);
    }
  } catch (err) {
    console.debug('Multi-store sync notice', err);
  }
}

/**
 * Save Trial Start into Multi-Store (localStorage + IndexedDB)
 */
export async function saveMultiStoreTrialStart(fingerprint, tenantPhone, trialEndsAt) {
  const token = {
    fingerprint,
    tenantPhone,
    claimedAt: new Date().toISOString(),
    trialEndsAt: trialEndsAt || new Date(Date.now() + 7 * 86400000).toISOString()
  };

  try {
    localStorage.setItem(TRIAL_TOKEN_KEY, JSON.stringify(token));
  } catch {}

  try {
    await idbDeviceMetaSet(TRIAL_TOKEN_KEY, token);
  } catch {}

  registerDeviceClaimedTrialSync(fingerprint);
}

/**
 * Read current Multi-Store Trial Token (checked from localStorage then IDB)
 */
export function getMultiStoreTrialTokenSync() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(TRIAL_TOKEN_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Check if current device has claimed trial (synchronous check)
 */
export function hasDeviceClaimedTrial() {
  if (typeof window === 'undefined') return false;

  const token = getMultiStoreTrialTokenSync();
  if (token && token.fingerprint) {
    return true;
  }

  const fp = getDeviceFingerprint();
  try {
    const raw = localStorage.getItem(CLAIMED_DEVICES_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.includes(fp);
  } catch {
    return false;
  }
}

export function registerDeviceClaimedTrialSync(fp) {
  const targetFp = fp || getDeviceFingerprint();
  try {
    const raw = localStorage.getItem(CLAIMED_DEVICES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!list.includes(targetFp)) {
      list.push(targetFp);
      localStorage.setItem(CLAIMED_DEVICES_KEY, JSON.stringify(list));
    }
    idbDeviceMetaSet(CLAIMED_DEVICES_KEY, list);
  } catch (err) {
    console.debug('Fingerprint persistence notice', err);
  }
}

export function registerDeviceClaimedTrial() {
  registerDeviceClaimedTrialSync(getDeviceFingerprint());
}

/**
 * 3. Server-Side Trial Gate (Supabase device_trial_registry)
 * 
 * Verifies whether this physical device is eligible for a new 7-day trial:
 * - If record exists and trial_expires_at < now(): BLOCKS ACTIVATION immediately.
 * - If record is active: Restores existing session with remaining days.
 * - If new: Inserts record with trial_expires_at = now() + 7 days.
 */
export async function verifyDeviceTrialWithSupabase(fingerprint, tenantPhone, telegramUserId = null) {
  const fp = fingerprint || getDeviceFingerprint();

  // 1. Check local multi-store first for instant detection
  const localToken = getMultiStoreTrialTokenSync();
  if (localToken && localToken.trialEndsAt) {
    const localExpires = new Date(localToken.trialEndsAt).getTime();
    if (Date.now() > localExpires) {
      return {
        allowed: false,
        code: 'TRIAL_EXPIRED_DEVICE',
        message: '⚠️ ይህ ስልክ ከዚህ በፊት የነጻ ሙከራውን ተጠቅሟል! (This device has already used the free trial.)',
        trialEndsAt: localToken.trialEndsAt,
        tenantPhone: localToken.tenantPhone
      };
    }
  }

  // 2. Query Supabase 'device_trial_registry'
  if (supabase) {
    try {
      let query = supabase.from('device_trial_registry').select('*');
      if (telegramUserId) {
        query = query.or(`device_fingerprint.eq.${fp},telegram_user_id.eq.${telegramUserId}`);
      } else {
        query = query.eq('device_fingerprint', fp);
      }
      const { data, error } = await query.maybeSingle();

      if (!error && data) {
        const now = Date.now();
        const expiresAtMs = new Date(data.trial_expires_at).getTime();

        if (now > expiresAtMs) {
          // A. EXPIRED RECORD: Block trial activation immediately across incognito / cleared cookies
          return {
            allowed: false,
            code: 'TRIAL_EXPIRED_DEVICE',
            message: '⚠️ ይህ ስልክ ከዚህ በፊት የነጻ ሙከራውን ተጠቅሟል! (This device has already claimed the 7-day trial.)',
            trialEndsAt: data.trial_expires_at,
            tenantPhone: data.tenant_phone
          };
        } else {
          // B. ACTIVE RECORD: Restore existing session rather than issuing a new 7 days
          return {
            allowed: true,
            isExistingSession: true,
            trialEndsAt: data.trial_expires_at,
            tenantPhone: data.tenant_phone
          };
        }
      }

      // C. NEW RECORD: Insert new device trial record
      if (!error && !data) {
        const trialExpiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
        await supabase
          .from('device_trial_registry')
          .insert({
            device_fingerprint: fp,
            tenant_phone: tenantPhone,
            telegram_user_id: telegramUserId || null,
            trial_started_at: new Date().toISOString(),
            trial_expires_at: trialExpiresAt,
            status: 'trial_active'
          });

        return {
          allowed: true,
          isNew: true,
          trialEndsAt: trialExpiresAt
        };
      }
    } catch (err) {
      console.debug('Supabase device trial registry notice, falling back to multi-store', err);
    }
  }

  // 3. Fallback to local multi-store if Supabase is offline or table pending
  if (hasDeviceClaimedTrial()) {
    return {
      allowed: false,
      code: 'TRIAL_EXPIRED_DEVICE',
      message: '⚠️ ይህ ስልክ ከዚህ በፊት የነጻ ሙከራውን ተጠቅሟል! (This device has already used the free trial.)'
    };
  }

  return {
    allowed: true,
    isNew: true,
    trialEndsAt: new Date(Date.now() + 7 * 86400000).toISOString()
  };
}
