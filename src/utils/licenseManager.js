/**
 * Selective Online-Gated Lifecycle & Anti-Tamper Offline License Manager
 * 
 * Provides:
 * 1. Encrypted Local License Token for Active Paid Subscribers.
 * 2. Monotonic Clock-Tampering Safeguards (detects when user rolls clock backward).
 * 3. 3-Day Expiry Warnings & Offline Expiration Lockouts.
 * 4. Offline Trial Gating (trial accounts must remain online).
 */

import { autoSave, autoLoad, idbSetLatestValidTimestamp, idbGetLatestValidTimestamp } from './storageEngine.js';

const LICENSE_SECRET = 'BoutiquePOS_ET_2026_SecureLicense_Key_800ETB_Sub';
const CLOCK_MISMATCH_MSG = '⚠️ የስልክዎ ሰዓት ትክክል አይደለም። እባክዎ ሰዓትዎን አስተካክለው በድጋሚ ይሞክሩ። (System clock mismatch detected. Please set your phone clock to automatic and reconnect).';

/**
 * Obfuscate/encrypt license payload with XOR-cipher & Base64
 */
function encodeToken(obj) {
  try {
    const json = JSON.stringify(obj);
    let out = '';
    for (let i = 0; i < json.length; i++) {
      out += String.fromCharCode(json.charCodeAt(i) ^ LICENSE_SECRET.charCodeAt(i % LICENSE_SECRET.length));
    }
    return btoa(unescape(encodeURIComponent(out)));
  } catch (e) {
    console.error('License encoding failure', e);
    return null;
  }
}

/**
 * Decrypt & verify license payload
 */
function decodeToken(tokenStr) {
  try {
    if (!tokenStr) return null;
    const raw = decodeURIComponent(escape(atob(tokenStr)));
    let out = '';
    for (let i = 0; i < raw.length; i++) {
      out += String.fromCharCode(raw.charCodeAt(i) ^ LICENSE_SECRET.charCodeAt(i % LICENSE_SECRET.length));
    }
    return JSON.parse(out);
  } catch (e) {
    console.debug('License decoding failure / invalid token', e);
    return null;
  }
}

const getStorageKey = (phone) => `boutique_license_${phone}_v1`;

/**
 * Store encrypted Local License Token for an active paid subscriber
 */
export function issueLicenseToken(tenant) {
  if (!tenant || !tenant.phone) return null;

  const existing = getLicenseToken(tenant.phone);
  const now = Date.now();
  
  // Expiry timestamp
  const expiryTime = tenant.subscriptionEndsAt
    ? new Date(tenant.subscriptionEndsAt).getTime()
    : now + 30 * 86400000;

  // Preserve highest verified valid time
  const lastValidTime = Math.max(
    now,
    existing?.last_valid_time || 0
  );

  const licensePayload = {
    tenant_phone: tenant.phone,
    status: tenant.status, // "active_paid"
    licensed_until: new Date(expiryTime).toISOString(),
    last_valid_time: lastValidTime,
    issued_at: new Date().toISOString(),
    tamper_flag: false
  };

  const encrypted = encodeToken(licensePayload);
  if (encrypted) {
    autoSave(getStorageKey(tenant.phone), encrypted);
  }

  return licensePayload;
}

/**
 * Retrieve decrypted Local License Token
 */
export function getLicenseToken(phone) {
  if (!phone) return null;
  const raw = autoLoad(getStorageKey(phone), null);
  if (!raw) return null;
  return decodeToken(raw);
}

/**
 * Record an offline activity (sale, expense, stock intake, repayment)
 * Monotonically advances last_valid_time and detects clock tampering.
 */
export function recordOfflineActivity(phone) {
  const currentDeviceTime = Date.now();
  idbSetLatestValidTimestamp(currentDeviceTime);

  if (!phone) return { success: true };
  
  const license = getLicenseToken(phone);
  if (!license) return { success: true };

  const lastValid = license.last_valid_time || 0;

  // Clock-Tampering Safeguard:
  // If current device time is earlier than last_valid_time (with a 45-second clock drift allowance)
  if (currentDeviceTime < (lastValid - 45000)) {
    license.tamper_flag = true;
    autoSave(getStorageKey(phone), encodeToken(license));
    return {
      success: false,
      tampered: true,
      reason: 'CLOCK_TAMPERED',
      message: CLOCK_MISMATCH_MSG,
      lastValidTime: lastValid,
      currentTime: currentDeviceTime
    };
  }

  // Update last_valid_time monotonically to latest
  license.last_valid_time = Math.max(currentDeviceTime, lastValid);
  license.tamper_flag = false;
  autoSave(getStorageKey(phone), encodeToken(license));

  return { success: true, last_valid_time: license.last_valid_time };
}

/**
 * Clear tamper flag once user connects to internet and verifies server time
 */
export function clearTamperFlagOnline(phone) {
  const license = getLicenseToken(phone);
  if (license) {
    license.tamper_flag = false;
    license.last_valid_time = Date.now();
    autoSave(getStorageKey(phone), encodeToken(license));
    return license;
  }
  return null;
}

/**
 * Check full access & license status for the current tenant
 */
export function verifySubscriptionAccess(tenant, isOnline) {
  if (!tenant) {
    return {
      canOperate: false,
      errorReason: 'NO_TENANT',
      message: 'No tenant session active.'
    };
  }

  const now = Date.now();

  // Universal Monotonic Clock-Tampering Check (IndexedDB / LocalStorage)
  let latestValid = 0;
  try {
    const rawLatest = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('boutique_latest_valid_timestamp_v1') || 0) : 0;
    latestValid = Math.max(latestValid, rawLatest);
  } catch {}

  let license = tenant.phone ? getLicenseToken(tenant.phone) : null;
  if (license?.last_valid_time) {
    latestValid = Math.max(latestValid, license.last_valid_time);
  }

  if ((license?.tamper_flag || (latestValid > 0 && now < (latestValid - 45000)))) {
    return {
      canOperate: false,
      isClockTampered: true,
      errorReason: 'CLOCK_TAMPERED',
      message: CLOCK_MISMATCH_MSG
    };
  }

  // Update latest valid timestamp forward monotonically
  idbSetLatestValidTimestamp(now);

  // 1. TRIAL ACCOUNTS: Must remain ONLINE
  if (tenant.status === 'trial') {
    if (!isOnline) {
      return {
        canOperate: false,
        isTrialOffline: true,
        errorReason: 'TRIAL_OFFLINE',
        message: '7-Day Free Trial requires an active internet connection. Please connect to Wi-Fi or Mobile Data to continue, or subscribe for full offline access.'
      };
    }

    const trialEnd = tenant.trialEndsAt ? new Date(tenant.trialEndsAt).getTime() : 0;
    if (now > trialEnd) {
      return {
        canOperate: false,
        isExpired: true,
        errorReason: 'TRIAL_EXPIRED',
        message: 'Your 7-day free trial has ended. Subscribe for 800 ETB/month to unlock your shop counter.'
      };
    }

    const trialDaysLeft = Math.max(1, Math.ceil((trialEnd - now) / 86400000));
    return {
      canOperate: true,
      status: 'trial',
      trialDaysLeft,
      isTrial: true
    };
  }

  // 2. ACTIVE PAID ACCOUNTS: Offline-Permitted with Local License Token
  if (tenant.status === 'active_paid') {
    let license = getLicenseToken(tenant.phone);
    if (!license) {
      license = issueLicenseToken(tenant);
    }

    const expiryTime = license?.licensed_until
      ? new Date(license.licensed_until).getTime()
      : (tenant.subscriptionEndsAt ? new Date(tenant.subscriptionEndsAt).getTime() : 0);

    const lastValid = license?.last_valid_time || 0;

    // A. Clock-Tampering Safeguard Check:
    // If device clock was moved backwards behind last verified valid action
    if ((license?.tamper_flag || (lastValid > 0 && now < (lastValid - 45000))) && !isOnline) {
      return {
        canOperate: false,
        isClockTampered: true,
        errorReason: 'CLOCK_TAMPERED',
        message: 'Device time mismatch detected. Connect to the internet to verify subscription.'
      };
    }

    // B. Hard Expiration Check:
    if (now > expiryTime) {
      return {
        canOperate: false,
        isExpired: true,
        errorReason: isOnline ? 'EXPIRED' : 'EXPIRED_OFFLINE',
        message: isOnline
          ? 'Subscription Expired. Renew for 800 ETB to continue using your shop portal.'
          : 'Subscription Expired. Please turn on Wi-Fi or Mobile Data to renew your 800 ETB monthly subscription.'
      };
    }

    // C. 3-Day Expiry Warning Notice:
    const msRemaining = expiryTime - now;
    const daysRemaining = Math.max(1, Math.ceil(msRemaining / 86400000));
    const is3DayWarning = msRemaining <= 3 * 86400000;

    const warningMsg = is3DayWarning
      ? `Subscription expires in ${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'}. Connect online to renew via Telebirr.`
      : null;

    return {
      canOperate: true,
      status: 'active_paid',
      offlinePermitted: true,
      daysRemaining,
      is3DayWarning,
      warningMessage: warningMsg,
      message: warningMsg
    };
  }

  // 3. EXPIRED_LOCKED OR OTHER
  return {
    canOperate: false,
    isExpired: true,
    errorReason: isOnline ? 'EXPIRED' : 'EXPIRED_OFFLINE',
    message: isOnline
      ? 'Subscription Expired. Renew for 800 ETB via Telebirr to continue.'
      : 'Subscription Expired. Please turn on Wi-Fi or Mobile Data to renew your 800 ETB monthly subscription.'
  };
}
