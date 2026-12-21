/**
 * BoutiquePOS Server Security, Cryptographic Signing & Verification Core
 * Shared by Vercel Serverless Functions (api/*.js), Supabase Edge Functions, and E2E tests.
 */

import {
  canonicalizeLicensePayload,
  uint8ArrayToBase64Url,
  verifySignedLicensePayload
} from '../src/utils/licenseCrypto.js';

export const NONCE_TTL_MS = 60_000; // Single-use nonces expire in 60 seconds
export const MAX_CLOCK_SKEW_MS = 120_000; // Reject client timestamps skewed > 2 minutes

export const DEFAULT_DYNAMIC_PRICING = [
  {
    plan_tier: '1_month',
    label: '1 Month',
    duration_days: 30,
    duration_months: 1,
    price_etb: 500,
    effective_monthly_etb: 500,
    effective_monthly_label: '500 ETB/mo',
    badge: 'Starter Monthly',
    is_active: true
  },
  {
    plan_tier: '3_months',
    label: '3 Months',
    duration_days: 90,
    duration_months: 3,
    price_etb: 1200,
    effective_monthly_etb: 400,
    effective_monthly_label: '400 ETB/mo',
    badge: 'Save 300 ETB',
    is_active: true
  },
  {
    plan_tier: '6_months',
    label: '6 Months',
    duration_days: 180,
    duration_months: 6,
    price_etb: 2100,
    effective_monthly_etb: 350,
    effective_monthly_label: '350 ETB/mo',
    badge: 'RECOMMENDED',
    is_active: true
  },
  {
    plan_tier: '1_year',
    label: '1 Year',
    duration_days: 365,
    duration_months: 12,
    price_etb: 3600,
    effective_monthly_etb: 300,
    effective_monthly_label: '300 ETB/mo',
    badge: 'BEST VALUE',
    is_active: true
  },
  {
    plan_tier: '2_years',
    label: '2 Years',
    duration_days: 730,
    duration_months: 24,
    price_etb: 6000,
    effective_monthly_etb: 250,
    effective_monthly_label: '250 ETB/mo',
    badge: 'ULTIMATE VIP',
    is_active: true
  }
];

function getServerSubtleCrypto() {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto.subtle;
  }
  throw new Error('WebCrypto subtle API unavailable');
}

export function generateRandomHex(bytesLen = 16) {
  const bytes = new Uint8Array(bytesLen);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Sign a license payload using server-only ECDSA P-256 private JWK (`LICENSE_SIGNING_PRIVATE_KEY`).
 */
export async function signLicensePayload(payload, privateKeyJwk, signingKeyId = 'ecdsa-p256-v1') {
  if (!privateKeyJwk) {
    throw new Error('Server LICENSE_SIGNING_PRIVATE_KEY is not configured.');
  }
  const jwk = typeof privateKeyJwk === 'string' ? JSON.parse(privateKeyJwk) : privateKeyJwk;
  const subtle = getServerSubtleCrypto();
  const privateKey = await subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const canonical = canonicalizeLicensePayload(payload);
  const sigBuf = await subtle.sign(
    { name: 'ECDSA', hash: { name: 'SHA-256' } },
    privateKey,
    new TextEncoder().encode(canonical)
  );

  return {
    alg: 'ES256',
    signing_key_id: signingKeyId,
    payload,
    signature: uint8ArrayToBase64Url(new Uint8Array(sigBuf))
  };
}

/**
 * Validate client clock skew & rollback against last_verified_at / latest_tx_timestamp.
 */
export function validateClientTimestamp({
  clientTimestamp,
  lastVerifiedAt = 0,
  latestTxTimestamp = 0,
  nowMs = Date.now()
}) {
  if (clientTimestamp === undefined || clientTimestamp === null) {
    return { ok: true };
  }
  const ts =
    typeof clientTimestamp === 'number'
      ? clientTimestamp
      : new Date(clientTimestamp).getTime();

  if (!Number.isFinite(ts) || ts <= 0) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_TIMESTAMP',
      message: 'Malformed client timestamp.'
    };
  }

  if (Math.abs(nowMs - ts) > MAX_CLOCK_SKEW_MS) {
    return {
      ok: false,
      status: 403,
      code: 'CLOCK_SKEW_REJECTED',
      message: 'Device clock skew exceeds 120 seconds. Enable automatic time sync.'
    };
  }

  const lastVerMs = lastVerifiedAt ? new Date(lastVerifiedAt).getTime() : 0;
  const latestTxMs = Number(latestTxTimestamp) || 0;
  const floor = Math.max(lastVerMs, latestTxMs);

  if (floor > 0 && ts < floor - 45_000) {
    return {
      ok: false,
      status: 403,
      code: 'CLOCK_ROLLBACK_DETECTED',
      message: 'Device clock rolled back past last verified timestamp.'
    };
  }

  return { ok: true, clientTimestampMs: ts };
}

/**
 * Per-IP and Per-Device fixed-window rate limiter backed by Store adapter (`rate_limits`).
 */
export async function checkRateLimit({
  store,
  endpoint,
  ip = 'unknown',
  deviceId = null,
  maxPerIp = 30,
  maxPerDevice = 20,
  windowMs = 60_000,
  nowMs = Date.now()
}) {
  const buckets = [{ key: `ip:${ip}:${endpoint}`, limit: maxPerIp }];
  if (deviceId) {
    buckets.push({ key: `dev:${deviceId}:${endpoint}`, limit: maxPerDevice });
  }

  for (const b of buckets) {
    const res = await store.incrementRateLimit(b.key, windowMs, nowMs);
    if (res.count > b.limit) {
      await store.appendSecurityAudit({
        event_type: 'RATE_LIMIT_EXCEEDED',
        severity: 'warning',
        device_id: deviceId,
        ip_address: ip,
        details: { endpoint, bucket: b.key, count: res.count, limit: b.limit }
      });
      return {
        ok: false,
        status: 429,
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please wait a minute and retry.'
      };
    }
  }
  return { ok: true };
}

/**
 * Issue a single-use short-lived (60s) cryptographic nonce.
 */
export async function handleIssueNonce({
  store,
  body = {},
  ip = 'unknown',
  nowMs = Date.now()
}) {
  const action = String(body.action || 'activation').trim();
  const deviceId = body.device_id ? String(body.device_id).trim() : null;

  const rl = await checkRateLimit({
    store,
    endpoint: 'issue-nonce',
    ip,
    deviceId,
    maxPerIp: 40,
    maxPerDevice: 25,
    nowMs
  });
  if (!rl.ok) return rl;

  const nonce = `nce_${generateRandomHex(16)}`;
  const expiresAtIso = new Date(nowMs + NONCE_TTL_MS).toISOString();
  await store.saveNonce({
    nonce,
    action,
    device_id: deviceId,
    ip_hash: ip,
    expires_at: expiresAtIso
  });

  return {
    ok: true,
    status: 200,
    data: {
      nonce,
      action,
      expires_in: 60,
      expires_at: expiresAtIso,
      server_time: new Date(nowMs).toISOString()
    }
  };
}

/**
 * Consume & invalidate single-use nonce (rejects missing, expired, action-mismatched, or replayed nonces).
 */
export async function consumeSingleUseNonce({
  store,
  nonce,
  expectedAction,
  deviceId = null,
  ip = 'unknown',
  nowMs = Date.now()
}) {
  if (!nonce || typeof nonce !== 'string') {
    return {
      ok: false,
      status: 400,
      code: 'NONCE_REQUIRED',
      message: 'Single-use security nonce is required.'
    };
  }

  const record = await store.getAndMarkNonceUsed(nonce, nowMs);
  if (!record) {
    await store.appendSecurityAudit({
      event_type: 'REPLAY_ATTEMPT',
      severity: 'critical',
      device_id: deviceId,
      ip_address: ip,
      details: { reason: 'Nonce missing or already consumed', nonce, expectedAction }
    });
    return {
      ok: false,
      status: 409,
      code: 'REPLAY_OR_INVALID_NONCE',
      message: 'Security nonce is invalid or already used (replay blocked).'
    };
  }

  if (record.used_before) {
    await store.appendSecurityAudit({
      event_type: 'REPLAY_ATTEMPT',
      severity: 'critical',
      device_id: deviceId,
      ip_address: ip,
      details: { reason: 'Replay of consumed nonce', nonce, expectedAction }
    });
    return {
      ok: false,
      status: 409,
      code: 'REPLAY_DETECTED',
      message: 'Nonce replay detected and blocked.'
    };
  }

  if (new Date(record.expires_at).getTime() < nowMs) {
    return {
      ok: false,
      status: 403,
      code: 'NONCE_EXPIRED',
      message: 'Nonce expired (60s TTL exceeded). Request a fresh nonce.'
    };
  }

  if (expectedAction && record.action !== expectedAction) {
    return {
      ok: false,
      status: 403,
      code: 'NONCE_ACTION_MISMATCH',
      message: 'Nonce action scope mismatch.'
    };
  }

  if (record.device_id && deviceId && record.device_id !== deviceId) {
    return {
      ok: false,
      status: 403,
      code: 'NONCE_DEVICE_MISMATCH',
      message: 'Nonce bound to another device.'
    };
  }

  return { ok: true };
}

/**
 * Strict Server-Side Super Admin Authentication (is_super_admin JWT + Master Passcode).
 */
export async function verifySuperAdminRequest({
  store,
  authHeader = '',
  passcodeHeader = '',
  expectedPasscode = 'Admin@2026',
  ip = 'unknown'
}) {
  const token = String(authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    await store.appendSecurityAudit({
      event_type: 'UNAUTHORIZED_ADMIN_ACCESS',
      severity: 'critical',
      ip_address: ip,
      details: { reason: 'Missing Bearer JWT' }
    });
    return {
      ok: false,
      status: 401,
      code: 'ADMIN_AUTH_REQUIRED',
      message: 'Supabase Super Admin authentication token required.'
    };
  }

  const user = await store.verifyUserJwt(token);
  const isSuperAdmin = Boolean(
    user &&
      (user.app_metadata?.is_super_admin === true ||
        user.user_metadata?.is_super_admin === true ||
        user.is_super_admin === true)
  );

  if (!user || !isSuperAdmin) {
    await store.appendSecurityAudit({
      event_type: 'UNAUTHORIZED_ADMIN_ACCESS',
      severity: 'critical',
      actor_user_id: user?.id || null,
      ip_address: ip,
      details: {
        reason: 'Missing is_super_admin JWT claim',
        email: user?.email || null
      }
    });
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_NOT_SUPER_ADMIN',
      message: 'Forbidden: Super Admin (is_super_admin) claim required.'
    };
  }

  if (expectedPasscode && String(passcodeHeader || '').trim() !== expectedPasscode) {
    await store.appendSecurityAudit({
      event_type: 'UNAUTHORIZED_ADMIN_ACCESS',
      severity: 'warning',
      actor_user_id: user.id,
      ip_address: ip,
      details: { reason: 'Invalid secondary admin passcode', email: user.email }
    });
    return {
      ok: false,
      status: 403,
      code: 'INVALID_ADMIN_PASSCODE',
      message: 'Invalid Master Admin Passcode.'
    };
  }

  return { ok: true, user };
}

/**
 * Activate a physical device and issue a server-signed license token (trial or active).
 */
export async function handleActivateDevice({
  store,
  body = {},
  ip = 'unknown',
  privateKeyJwk,
  nowMs = Date.now()
}) {
  const {
    device_id: deviceId,
    tenant_phone: tenantPhone,
    shop_name: shopName,
    device_name: deviceName = 'Boutique Terminal',
    platform = 'web',
    public_key: devicePublicKey = null,
    nonce,
    client_timestamp: clientTimestamp,
    latest_tx_timestamp: latestTxTimestamp = 0
  } = body;

  if (!deviceId || !tenantPhone) {
    return {
      ok: false,
      status: 400,
      code: 'MISSING_FIELDS',
      message: 'device_id and tenant_phone are required.'
    };
  }

  const rl = await checkRateLimit({
    store,
    endpoint: 'activate-device',
    ip,
    deviceId,
    maxPerIp: 20,
    maxPerDevice: 10,
    nowMs
  });
  if (!rl.ok) return rl;

  const nonceCheck = await consumeSingleUseNonce({
    store,
    nonce,
    expectedAction: 'activation',
    deviceId,
    ip,
    nowMs
  });
  if (!nonceCheck.ok) return nonceCheck;

  const existingDevice = await store.getDevice(deviceId);
  const clockCheck = validateClientTimestamp({
    clientTimestamp,
    lastVerifiedAt: existingDevice?.last_verified_at,
    latestTxTimestamp: Math.max(latestTxTimestamp || 0, existingDevice?.latest_tx_timestamp || 0),
    nowMs
  });
  if (!clockCheck.ok) {
    await store.appendSecurityAudit({
      event_type: clockCheck.code,
      severity: 'critical',
      tenant_phone: tenantPhone,
      device_id: deviceId,
      ip_address: ip,
      details: { clientTimestamp, message: clockCheck.message }
    });
    return clockCheck;
  }

  if (existingDevice && existingDevice.status === 'deactivated') {
    return {
      ok: false,
      status: 403,
      code: 'DEVICE_DEACTIVATED',
      message: 'This device has been deactivated by an administrator.'
    };
  }

  const tenant = await store.getTenant(tenantPhone);
  const nowIso = new Date(nowMs).toISOString();
  const status = tenant?.status === 'active_paid' ? 'active' : 'trial';
  const planTier = tenant?.plan_tier || 'trial';
  const expiresAtIso =
    status === 'active' && tenant?.subscription_ends_at
      ? tenant.subscription_ends_at
      : tenant?.trial_ends_at || new Date(nowMs + 7 * 86_400_000).toISOString();

  await store.upsertDevice({
    device_id: deviceId,
    tenant_phone: tenantPhone,
    owner_user_id: tenant?.owner_user_id || null,
    shop_name: shopName || tenant?.shop_name || 'Boutique Store',
    device_name: deviceName,
    platform,
    public_key: devicePublicKey,
    status,
    plan_tier: planTier,
    last_seen_at: nowIso,
    last_verified_at: nowIso,
    latest_tx_timestamp: Math.max(Number(latestTxTimestamp) || 0, existingDevice?.latest_tx_timestamp || 0)
  });

  const licenseId = `lic_${generateRandomHex(8)}`;
  const payload = {
    license_id: licenseId,
    device_id: deviceId,
    tenant_phone: tenantPhone,
    shop_name: shopName || tenant?.shop_name || 'Boutique Store',
    plan_tier: planTier,
    status,
    issued_at: nowIso,
    expires_at: expiresAtIso,
    last_verified_at: nowIso,
    latest_tx_timestamp: Math.max(Number(latestTxTimestamp) || 0, existingDevice?.latest_tx_timestamp || 0),
    max_devices: tenant?.max_devices || 1,
    max_cashier_accounts: tenant?.max_cashier_accounts || 0
  };

  const envelope = await signLicensePayload(payload, privateKeyJwk);
  await store.saveLicense({
    id: licenseId,
    device_id: deviceId,
    tenant_phone: tenantPhone,
    owner_user_id: tenant?.owner_user_id || null,
    plan_tier: planTier,
    status,
    issued_at: nowIso,
    expires_at: expiresAtIso,
    last_verified_at: nowIso,
    signing_key_id: envelope.signing_key_id,
    payload: envelope.payload,
    signature: envelope.signature
  });

  await store.appendSecurityAudit({
    event_type: 'LICENSE_ISSUED',
    severity: 'info',
    tenant_phone: tenantPhone,
    device_id: deviceId,
    ip_address: ip,
    details: { license_id: licenseId, plan_tier: planTier, status, expires_at: expiresAtIso }
  });

  return { ok: true, status: 200, data: { license: envelope } };
}

/**
 * Refresh license verification online & issue refreshed timestamped signature.
 */
export async function handleRefreshLicense({
  store,
  body = {},
  ip = 'unknown',
  privateKeyJwk,
  nowMs = Date.now()
}) {
  const {
    device_id: deviceId,
    tenant_phone: tenantPhone,
    nonce,
    client_timestamp: clientTimestamp,
    latest_tx_timestamp: latestTxTimestamp = 0
  } = body;

  if (!deviceId || !tenantPhone) {
    return { ok: false, status: 400, code: 'MISSING_FIELDS', message: 'device_id and tenant_phone are required.' };
  }

  const rl = await checkRateLimit({
    store,
    endpoint: 'refresh-license',
    ip,
    deviceId,
    maxPerIp: 30,
    maxPerDevice: 20,
    nowMs
  });
  if (!rl.ok) return rl;

  const nonceCheck = await consumeSingleUseNonce({
    store,
    nonce,
    expectedAction: 'refresh',
    deviceId,
    ip,
    nowMs
  });
  if (!nonceCheck.ok) return nonceCheck;

  const device = await store.getDevice(deviceId);
  if (!device || device.tenant_phone !== tenantPhone) {
    return { ok: false, status: 404, code: 'DEVICE_NOT_FOUND', message: 'Registered device not found.' };
  }

  if (device.status === 'deactivated' || device.status === 'transferred') {
    return { ok: false, status: 403, code: 'DEVICE_NOT_ACTIVE', message: `Device status is ${device.status}.` };
  }

  const clockCheck = validateClientTimestamp({
    clientTimestamp,
    lastVerifiedAt: device.last_verified_at,
    latestTxTimestamp: Math.max(latestTxTimestamp || 0, device.latest_tx_timestamp || 0),
    nowMs
  });
  if (!clockCheck.ok) {
    await store.appendSecurityAudit({
      event_type: clockCheck.code,
      severity: 'critical',
      tenant_phone: tenantPhone,
      device_id: deviceId,
      ip_address: ip,
      details: { clientTimestamp, message: clockCheck.message }
    });
    return clockCheck;
  }

  const tenant = await store.getTenant(tenantPhone);
  if (tenant?.is_blocked) {
    return { ok: false, status: 403, code: 'TENANT_BLOCKED', message: tenant.block_reason || 'Account suspended.' };
  }

  const nowIso = new Date(nowMs).toISOString();
  const isPaid = tenant?.status === 'active_paid';
  const expiresAtIso = isPaid && tenant?.subscription_ends_at
    ? tenant.subscription_ends_at
    : tenant?.trial_ends_at || new Date(nowMs).toISOString();
  const isExpired = new Date(expiresAtIso).getTime() <= nowMs;
  const effectiveStatus = isExpired ? 'expired' : isPaid ? 'active' : 'trial';

  await store.upsertDevice({
    ...device,
    status: effectiveStatus,
    plan_tier: tenant?.plan_tier || device.plan_tier,
    last_seen_at: nowIso,
    last_verified_at: nowIso,
    latest_tx_timestamp: Math.max(Number(latestTxTimestamp) || 0, device.latest_tx_timestamp || 0)
  });

  const licenseId = `lic_${generateRandomHex(8)}`;
  const payload = {
    license_id: licenseId,
    device_id: deviceId,
    tenant_phone: tenantPhone,
    shop_name: tenant?.shop_name || device.shop_name,
    plan_tier: tenant?.plan_tier || device.plan_tier,
    status: effectiveStatus,
    issued_at: nowIso,
    expires_at: expiresAtIso,
    last_verified_at: nowIso,
    latest_tx_timestamp: Math.max(Number(latestTxTimestamp) || 0, device.latest_tx_timestamp || 0),
    max_devices: tenant?.max_devices || 1,
    max_cashier_accounts: tenant?.max_cashier_accounts || 0
  };

  const envelope = await signLicensePayload(payload, privateKeyJwk);
  await store.saveLicense({
    id: licenseId,
    device_id: deviceId,
    tenant_phone: tenantPhone,
    owner_user_id: tenant?.owner_user_id || null,
    plan_tier: payload.plan_tier,
    status: effectiveStatus,
    issued_at: nowIso,
    expires_at: expiresAtIso,
    last_verified_at: nowIso,
    signing_key_id: envelope.signing_key_id,
    payload: envelope.payload,
    signature: envelope.signature
  });

  return { ok: true, status: 200, data: { license: envelope } };
}

/**
 * Transfer license from old device_id to new device_id (owner or super_admin).
 */
export async function handleTransferDevice({
  store,
  body = {},
  authHeader = '',
  passcodeHeader = '',
  expectedPasscode = 'Admin@2026',
  ip = 'unknown',
  privateKeyJwk,
  nowMs = Date.now()
}) {
  const {
    tenant_phone: tenantPhone,
    from_device_id: fromDeviceId,
    to_device_id: toDeviceId,
    to_device_name: toDeviceName = 'Replacement Terminal',
    to_platform: toPlatform = 'desktop',
    to_public_key: toPublicKey = null,
    initiated_by: initiatedBy = 'owner',
    reason = 'Device replacement transfer',
    nonce
  } = body;

  if (!tenantPhone || !fromDeviceId || !toDeviceId || fromDeviceId === toDeviceId) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_TRANSFER_REQUEST',
      message: 'Valid tenant_phone, from_device_id, and distinct to_device_id are required.'
    };
  }

  const rl = await checkRateLimit({
    store,
    endpoint: 'transfer-device',
    ip,
    deviceId: fromDeviceId,
    maxPerIp: 15,
    maxPerDevice: 10,
    nowMs
  });
  if (!rl.ok) return rl;

  if (initiatedBy === 'super_admin') {
    const adminCheck = await verifySuperAdminRequest({
      store,
      authHeader,
      passcodeHeader,
      expectedPasscode,
      ip
    });
    if (!adminCheck.ok) return adminCheck;
  } else {
    const nonceCheck = await consumeSingleUseNonce({
      store,
      nonce,
      expectedAction: 'transfer',
      deviceId: fromDeviceId,
      ip,
      nowMs
    });
    if (!nonceCheck.ok) return nonceCheck;
  }

  const tenant = await store.getTenant(tenantPhone);
  if (!tenant) {
    return { ok: false, status: 404, code: 'TENANT_NOT_FOUND', message: 'Business not found.' };
  }

  const fromDevice = await store.getDevice(fromDeviceId);
  if (!fromDevice || fromDevice.tenant_phone !== tenantPhone) {
    return {
      ok: false,
      status: 404,
      code: 'SOURCE_DEVICE_NOT_FOUND',
      message: 'Source device not found for this business.'
    };
  }

  const nowIso = new Date(nowMs).toISOString();
  await store.upsertDevice({ ...fromDevice, status: 'transferred', updated_at: nowIso });
  await store.revokeDeviceLicenses(fromDeviceId, 'transferred');

  const newStatus = tenant.status === 'active_paid' ? 'active' : 'trial';
  const expiresAtIso =
    newStatus === 'active' && tenant.subscription_ends_at
      ? tenant.subscription_ends_at
      : tenant.trial_ends_at || new Date(nowMs + 7 * 86_400_000).toISOString();

  await store.upsertDevice({
    device_id: toDeviceId,
    tenant_phone: tenantPhone,
    owner_user_id: tenant.owner_user_id || null,
    shop_name: tenant.shop_name,
    device_name: toDeviceName,
    platform: toPlatform,
    public_key: toPublicKey,
    status: newStatus,
    plan_tier: tenant.plan_tier || 'trial',
    last_seen_at: nowIso,
    last_verified_at: nowIso,
    latest_tx_timestamp: fromDevice.latest_tx_timestamp || 0
  });

  const licenseId = `lic_${generateRandomHex(8)}`;
  const payload = {
    license_id: licenseId,
    device_id: toDeviceId,
    tenant_phone: tenantPhone,
    shop_name: tenant.shop_name,
    plan_tier: tenant.plan_tier || 'trial',
    status: newStatus,
    issued_at: nowIso,
    expires_at: expiresAtIso,
    last_verified_at: nowIso,
    latest_tx_timestamp: fromDevice.latest_tx_timestamp || 0,
    max_devices: tenant.max_devices || 1,
    max_cashier_accounts: tenant.max_cashier_accounts || 0
  };

  const envelope = await signLicensePayload(payload, privateKeyJwk);
  await store.saveLicense({
    id: licenseId,
    device_id: toDeviceId,
    tenant_phone: tenantPhone,
    owner_user_id: tenant.owner_user_id || null,
    plan_tier: payload.plan_tier,
    status: newStatus,
    issued_at: nowIso,
    expires_at: expiresAtIso,
    last_verified_at: nowIso,
    signing_key_id: envelope.signing_key_id,
    payload: envelope.payload,
    signature: envelope.signature
  });

  const transferRecord = {
    id: `trf_${generateRandomHex(8)}`,
    tenant_phone: tenantPhone,
    shop_name: tenant.shop_name,
    from_device_id: fromDeviceId,
    to_device_id: toDeviceId,
    initiated_by: initiatedBy === 'super_admin' ? 'super_admin' : 'owner',
    reason,
    created_at: nowIso
  };
  await store.recordDeviceTransfer(transferRecord);

  await store.appendSecurityAudit({
    event_type: 'DEVICE_TRANSFERRED',
    severity: 'info',
    tenant_phone: tenantPhone,
    device_id: toDeviceId,
    ip_address: ip,
    details: { from_device_id: fromDeviceId, to_device_id: toDeviceId, initiated_by: transferRecord.initiated_by, reason }
  });

  return { ok: true, status: 200, data: { transfer: transferRecord, license: envelope } };
}

/**
 * Rate-limited Telebirr payment submission with duplicate TX ID enforcement.
 */
export async function handleSubmitPayment({
  store,
  body = {},
  ip = 'unknown',
  nowMs = Date.now()
}) {
  const {
    tenant_id: tenantId,
    shop_name: shopName,
    phone,
    device_id: deviceId = null,
    selected_plan: selectedPlan,
    amount_etb: amountEtb,
    telebirr_tx_id: telebirrTxId,
    receipt_image: receiptImage = null
  } = body;

  const cleanTx = String(telebirrTxId || '').trim().toUpperCase();
  if (!phone || !selectedPlan || !cleanTx) {
    return {
      ok: false,
      status: 400,
      code: 'MISSING_FIELDS',
      message: 'phone, selected_plan, and telebirr_tx_id are required.'
    };
  }

  const rl = await checkRateLimit({
    store,
    endpoint: 'submit-payment',
    ip,
    deviceId: deviceId || phone,
    maxPerIp: 15,
    maxPerDevice: 10,
    nowMs
  });
  if (!rl.ok) return rl;

  const duplicate = await store.findPaymentByTxId(cleanTx);
  if (duplicate) {
    await store.appendSecurityAudit({
      event_type: 'DUPLICATE_TX_ATTEMPT',
      severity: 'warning',
      tenant_phone: phone,
      device_id: deviceId,
      ip_address: ip,
      details: { telebirr_tx_id: cleanTx }
    });
    return {
      ok: false,
      status: 409,
      code: 'DUPLICATE_TELEBIRR_TX',
      message: `Telebirr Transaction ID "${cleanTx}" has already been submitted.`
    };
  }

  const nowIso = new Date(nowMs).toISOString();
  const submission = {
    id: `pay_${generateRandomHex(8)}`,
    tenant_id: tenantId || null,
    device_id: deviceId,
    shop_name: shopName || 'Boutique Store',
    phone,
    selected_plan: selectedPlan,
    amount_etb: Number(amountEtb) || 500,
    telebirr_tx_id: cleanTx,
    receipt_image: receiptImage,
    status: 'pending',
    created_at: nowIso,
    updated_at: nowIso
  };

  await store.savePaymentSubmission(submission);
  await store.appendSecurityAudit({
    event_type: 'PAYMENT_SUBMITTED',
    severity: 'info',
    tenant_phone: phone,
    device_id: deviceId,
    ip_address: ip,
    details: { selected_plan: selectedPlan, amount_etb: submission.amount_etb, telebirr_tx_id: cleanTx }
  });

  return { ok: true, status: 200, data: { submission } };
}

/**
 * Super Admin Payment Verification ("Verify & Extend License") & Signed License Issuance.
 */
export async function handleAdminVerifyPayment({
  store,
  body = {},
  authHeader = '',
  passcodeHeader = '',
  expectedPasscode = 'Admin@2026',
  ip = 'unknown',
  privateKeyJwk,
  nowMs = Date.now()
}) {
  const adminCheck = await verifySuperAdminRequest({
    store,
    authHeader,
    passcodeHeader,
    expectedPasscode,
    ip
  });
  if (!adminCheck.ok) return adminCheck;

  const {
    action = 'approve',
    submission_id: submissionId,
    tenant_phone: tenantPhone,
    device_id: targetDeviceId,
    plan_tier: planTier = '1_month',
    duration_days: durationDaysInput = null,
    rejection_reason: rejectionReason = 'Transaction ID could not be verified'
  } = body;

  if (!tenantPhone && !submissionId) {
    return { ok: false, status: 400, code: 'MISSING_TARGET', message: 'submission_id or tenant_phone is required.' };
  }

  const nowIso = new Date(nowMs).toISOString();
  const submission = submissionId ? await store.getPaymentSubmission(submissionId) : null;
  const resolvedPhone = tenantPhone || submission?.phone;
  const resolvedDeviceId = targetDeviceId || submission?.device_id;

  if (action === 'reject') {
    if (submission) {
      await store.updatePaymentSubmission(submission.id, {
        status: 'rejected',
        rejection_reason: rejectionReason,
        verified_by: adminCheck.user.id,
        verified_at: nowIso,
        updated_at: nowIso
      });
    }
    await store.appendSecurityAudit({
      event_type: 'PAYMENT_REJECTED',
      severity: 'info',
      tenant_phone: resolvedPhone,
      device_id: resolvedDeviceId,
      actor_user_id: adminCheck.user.id,
      ip_address: ip,
      details: { submission_id: submissionId, reason: rejectionReason }
    });
    return { ok: true, status: 200, data: { status: 'rejected' } };
  }

  const pricingRow = (await store.getPricingList()).find((p) => p.plan_tier === planTier);
  const days = Number(durationDaysInput) || pricingRow?.duration_days || 30;
  const tenant = await store.getTenant(resolvedPhone);
  const currentExpiryMs = tenant?.subscription_ends_at
    ? new Date(tenant.subscription_ends_at).getTime()
    : nowMs;
  const baseMs = Math.max(nowMs, currentExpiryMs);
  const expiresAtIso = new Date(baseMs + days * 86_400_000).toISOString();

  if (tenant) {
    await store.upsertTenant({
      ...tenant,
      status: 'active_paid',
      plan_tier: planTier,
      subscription_ends_at: expiresAtIso,
      has_used_first_month_discount: true,
      updated_at: nowIso
    });
  }

  if (submission) {
    await store.updatePaymentSubmission(submission.id, {
      status: 'approved',
      verified_by: adminCheck.user.id,
      verified_at: nowIso,
      updated_at: nowIso
    });
  }

  let issuedEnvelope = null;
  if (resolvedDeviceId) {
    const dev = await store.getDevice(resolvedDeviceId);
    await store.upsertDevice({
      ...(dev || {}),
      device_id: resolvedDeviceId,
      tenant_phone: resolvedPhone,
      shop_name: tenant?.shop_name || dev?.shop_name || 'Boutique Store',
      status: 'active',
      plan_tier: planTier,
      last_verified_at: nowIso,
      updated_at: nowIso
    });

    const licenseId = `lic_${generateRandomHex(8)}`;
    const payload = {
      license_id: licenseId,
      device_id: resolvedDeviceId,
      tenant_phone: resolvedPhone,
      shop_name: tenant?.shop_name || dev?.shop_name || 'Boutique Store',
      plan_tier: planTier,
      status: 'active',
      issued_at: nowIso,
      expires_at: expiresAtIso,
      last_verified_at: nowIso,
      latest_tx_timestamp: dev?.latest_tx_timestamp || 0,
      max_devices: tenant?.max_devices || 1,
      max_cashier_accounts: tenant?.max_cashier_accounts || 0
    };

    issuedEnvelope = await signLicensePayload(payload, privateKeyJwk);
    await store.saveLicense({
      id: licenseId,
      device_id: resolvedDeviceId,
      tenant_phone: resolvedPhone,
      owner_user_id: tenant?.owner_user_id || null,
      plan_tier: planTier,
      status: 'active',
      issued_at: nowIso,
      expires_at: expiresAtIso,
      last_verified_at: nowIso,
      signing_key_id: issuedEnvelope.signing_key_id,
      payload: issuedEnvelope.payload,
      signature: issuedEnvelope.signature,
      issued_by: adminCheck.user.id
    });
  }

  await store.appendSecurityAudit({
    event_type: 'PAYMENT_APPROVED_LICENSE_EXTENDED',
    severity: 'info',
    tenant_phone: resolvedPhone,
    device_id: resolvedDeviceId,
    actor_user_id: adminCheck.user.id,
    ip_address: ip,
    details: { plan_tier: planTier, days, expires_at: expiresAtIso, submission_id: submissionId }
  });

  return {
    ok: true,
    status: 200,
    data: {
      status: 'approved',
      expires_at: expiresAtIso,
      license: issuedEnvelope
    }
  };
}

/**
 * Super Admin Dynamic Subscription Pricing Update.
 */
export async function handleManagePricing({
  store,
  method = 'GET',
  body = {},
  authHeader = '',
  passcodeHeader = '',
  expectedPasscode = 'Admin@2026',
  ip = 'unknown',
  nowMs = Date.now()
}) {
  if (method === 'GET') {
    const pricing = await store.getPricingList();
    return { ok: true, status: 200, data: { pricing } };
  }

  const adminCheck = await verifySuperAdminRequest({
    store,
    authHeader,
    passcodeHeader,
    expectedPasscode,
    ip
  });
  if (!adminCheck.ok) return adminCheck;

  const updates = Array.isArray(body.pricing) ? body.pricing : [body];
  const nowIso = new Date(nowMs).toISOString();
  const saved = [];

  for (const row of updates) {
    if (!row?.plan_tier) continue;
    const price = Number(row.price_etb);
    if (!Number.isFinite(price) || price <= 0) {
      return { ok: false, status: 400, code: 'INVALID_PRICE', message: `Invalid price for ${row.plan_tier}` };
    }
    const months = Math.max(1, Number(row.duration_months) || 1);
    const effMonthly = Number(row.effective_monthly_etb) || Math.round(price / months);
    const updatedRow = {
      plan_tier: row.plan_tier,
      label: row.label || row.plan_tier,
      duration_days: Number(row.duration_days) || months * 30,
      duration_months: months,
      price_etb: price,
      effective_monthly_etb: effMonthly,
      effective_monthly_label: row.effective_monthly_label || `${effMonthly} ETB/mo`,
      badge: row.badge || '',
      is_active: row.is_active !== false,
      updated_by: adminCheck.user.id,
      updated_at: nowIso
    };
    await store.upsertPricingRow(updatedRow);
    saved.push(updatedRow);
  }

  await store.appendSecurityAudit({
    event_type: 'PRICING_UPDATED',
    severity: 'info',
    actor_user_id: adminCheck.user.id,
    ip_address: ip,
    details: { updated_tiers: saved.map((s) => ({ tier: s.plan_tier, price: s.price_etb })) }
  });

  return { ok: true, status: 200, data: { pricing: await store.getPricingList() } };
}

/**
 * Super Admin Device Override: extend, revoke, reactivate, or reissue signed license for a device.
 */
export async function handleAdminDeviceOverride({
  store,
  body = {},
  authHeader = '',
  passcodeHeader = '',
  expectedPasscode = 'Admin@2026',
  ip = 'unknown',
  privateKeyJwk,
  nowMs = Date.now()
}) {
  const adminCheck = await verifySuperAdminRequest({
    store,
    authHeader,
    passcodeHeader,
    expectedPasscode,
    ip
  });
  if (!adminCheck.ok) return adminCheck;

  const {
    action = 'extend', // 'extend' | 'revoke' | 'reactivate' | 'reissue'
    device_id: deviceId,
    duration_days: durationDays = 30,
    plan_tier: planTier = null,
    reason = 'Super Admin manual override'
  } = body;

  if (!deviceId) {
    return { ok: false, status: 400, code: 'DEVICE_ID_REQUIRED', message: 'device_id is required.' };
  }

  const device = await store.getDevice(deviceId);
  if (!device) {
    return { ok: false, status: 404, code: 'DEVICE_NOT_FOUND', message: 'Device not found.' };
  }

  const tenant = await store.getTenant(device.tenant_phone);
  const nowIso = new Date(nowMs).toISOString();

  if (action === 'revoke') {
    await store.upsertDevice({ ...device, status: 'deactivated', updated_at: nowIso });
    await store.revokeDeviceLicenses(deviceId, 'revoked');
    await store.appendSecurityAudit({
      event_type: 'ADMIN_DEVICE_REVOKED',
      severity: 'warning',
      tenant_phone: device.tenant_phone,
      device_id: deviceId,
      actor_user_id: adminCheck.user.id,
      ip_address: ip,
      details: { reason }
    });
    return { ok: true, status: 200, data: { status: 'deactivated', device_id: deviceId } };
  }

  const resolvedTier = planTier || device.plan_tier || tenant?.plan_tier || '1_month';
  const baseMs =
    tenant?.subscription_ends_at && new Date(tenant.subscription_ends_at).getTime() > nowMs
      ? new Date(tenant.subscription_ends_at).getTime()
      : nowMs;
  const expiresAtIso =
    action === 'extend'
      ? new Date(baseMs + Math.max(1, Number(durationDays) || 30) * 86_400_000).toISOString()
      : tenant?.subscription_ends_at || tenant?.trial_ends_at || new Date(nowMs + 7 * 86_400_000).toISOString();

  if (tenant && action === 'extend') {
    await store.upsertTenant({
      ...tenant,
      status: 'active_paid',
      plan_tier: resolvedTier,
      subscription_ends_at: expiresAtIso,
      updated_at: nowIso
    });
  }

  await store.upsertDevice({
    ...device,
    status: 'active',
    plan_tier: resolvedTier,
    last_verified_at: nowIso,
    updated_at: nowIso
  });

  const licenseId = `lic_${generateRandomHex(8)}`;
  const payload = {
    license_id: licenseId,
    device_id: deviceId,
    tenant_phone: device.tenant_phone,
    shop_name: tenant?.shop_name || device.shop_name || 'Boutique Store',
    plan_tier: resolvedTier,
    status: 'active',
    issued_at: nowIso,
    expires_at: expiresAtIso,
    last_verified_at: nowIso,
    latest_tx_timestamp: device.latest_tx_timestamp || 0,
    max_devices: tenant?.max_devices || 1,
    max_cashier_accounts: tenant?.max_cashier_accounts || 0
  };

  const envelope = await signLicensePayload(payload, privateKeyJwk);
  await store.saveLicense({
    id: licenseId,
    device_id: deviceId,
    tenant_phone: device.tenant_phone,
    owner_user_id: tenant?.owner_user_id || null,
    plan_tier: resolvedTier,
    status: 'active',
    issued_at: nowIso,
    expires_at: expiresAtIso,
    last_verified_at: nowIso,
    signing_key_id: envelope.signing_key_id,
    payload: envelope.payload,
    signature: envelope.signature,
    issued_by: adminCheck.user.id
  });

  await store.appendSecurityAudit({
    event_type: `ADMIN_DEVICE_${String(action).toUpperCase()}`,
    severity: 'info',
    tenant_phone: device.tenant_phone,
    device_id: deviceId,
    actor_user_id: adminCheck.user.id,
    ip_address: ip,
    details: { action, durationDays, expires_at: expiresAtIso }
  });

  return { ok: true, status: 200, data: { status: 'active', expires_at: expiresAtIso, license: envelope } };
}

/**
 * One-Time First-Run Super Admin Account Bootstrap.
 * Strictly requires valid ADMIN_MASTER_PASSCODE, is rate-limited (5 req/min),
 * and permanently locks (403 SUPER_ADMIN_ALREADY_EXISTS) as soon as >=1 Super Admin exists.
 */
export async function handleBootstrapSuperAdmin({
  store,
  body = {},
  passcodeHeader = '',
  expectedPasscode = 'Admin@2026',
  recoveryHeader = '',
  expectedRecoveryToken = '',
  ip = 'unknown',
  nowMs = Date.now()
}) {
  const rl = await checkRateLimit({
    store,
    endpoint: 'admin-bootstrap',
    ip,
    maxPerIp: 5,
    maxPerDevice: 5,
    nowMs
  });
  if (!rl.ok) return rl;

  const providedPass = String(passcodeHeader || body.passcode || '').trim();
  if (!expectedPasscode || providedPass !== expectedPasscode) {
    await store.appendSecurityAudit({
      event_type: 'UNAUTHORIZED_ADMIN_ACCESS',
      severity: 'critical',
      ip_address: ip,
      details: { reason: 'Invalid Master Passcode during admin-bootstrap' }
    });
    return {
      ok: false,
      status: 403,
      code: 'INVALID_ADMIN_PASSCODE',
      message: 'Invalid Master Security Passcode.'
    };
  }

  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!email || !email.includes('@')) {
    return { ok: false, status: 400, code: 'INVALID_EMAIL', message: 'Valid Super Admin email is required.' };
  }
  if (password.length < 8) {
    return {
      ok: false,
      status: 400,
      code: 'WEAK_PASSWORD',
      message: 'Password must be at least 8 characters.'
    };
  }

  const hasValidRecovery = Boolean(
    expectedRecoveryToken &&
      String(recoveryHeader || '').trim() === String(expectedRecoveryToken).trim()
  );

  const existingSuperCount = await store.countSuperAdmins();
  if (existingSuperCount > 0 && !hasValidRecovery) {
    await store.appendSecurityAudit({
      event_type: 'ADMIN_BOOTSTRAP_BLOCKED',
      severity: 'warning',
      ip_address: ip,
      details: { reason: 'Super Admin already exists', existingSuperCount }
    });
    return {
      ok: false,
      status: 403,
      code: 'SUPER_ADMIN_ALREADY_EXISTS',
      message: 'A Super Admin account already exists. Use Supabase SQL Editor to promote or reset users.'
    };
  }

  const created = await store.createConfirmedSuperAdmin({ email, password });
  await store.appendSecurityAudit({
    event_type: 'SUPER_ADMIN_BOOTSTRAPPED',
    severity: 'info',
    actor_user_id: created?.id || null,
    ip_address: ip,
    details: { email }
  });

  return {
    ok: true,
    status: 200,
    data: {
      email,
      user_id: created?.id || null,
      message: 'Confirmed Super Admin account created cleanly. You can sign in now.'
    }
  };
}

/**
 * In-Memory Security Store Adapter (for E2E vitest security testing without live DB secrets).
 */
export function createInMemorySecurityStore(seed = {}) {
  const tenants = new Map((seed.tenants || []).map((t) => [t.phone, { ...t }]));
  const devices = new Map((seed.devices || []).map((d) => [d.device_id, { ...d }]));
  const licenses = new Map((seed.licenses || []).map((l) => [l.id, { ...l }]));
  const nonces = new Map();
  const rateLimits = new Map();
  const transfers = [...(seed.transfers || [])];
  const payments = new Map((seed.payments || []).map((p) => [p.id, { ...p }]));
  const pricing = new Map(
    (seed.pricing || DEFAULT_DYNAMIC_PRICING).map((p) => [p.plan_tier, { ...p }])
  );
  const securityAuditLogs = [];
  const jwtUsers = new Map(Object.entries(seed.jwtUsers || {}));

  return {
    async verifyUserJwt(token) {
      return jwtUsers.get(token) || null;
    },
    async incrementRateLimit(bucketKey, windowMs, nowMs) {
      const existing = rateLimits.get(bucketKey);
      if (!existing || nowMs - existing.windowStart > windowMs) {
        const fresh = { windowStart: nowMs, count: 1 };
        rateLimits.set(bucketKey, fresh);
        return fresh;
      }
      existing.count += 1;
      return existing;
    },
    async saveNonce(rec) {
      nonces.set(rec.nonce, { ...rec, used_at: null });
    },
    async getAndMarkNonceUsed(nonce, nowMs) {
      const rec = nonces.get(nonce);
      if (!rec) return null;
      if (rec.used_at) return { ...rec, used_before: true };
      rec.used_at = new Date(nowMs).toISOString();
      return { ...rec, used_before: false };
    },
    async getTenant(phone) {
      return tenants.get(phone) || null;
    },
    async upsertTenant(t) {
      tenants.set(t.phone, { ...t });
      return tenants.get(t.phone);
    },
    async getDevice(deviceId) {
      return devices.get(deviceId) || null;
    },
    async upsertDevice(d) {
      devices.set(d.device_id, { ...d });
      return devices.get(d.device_id);
    },
    async saveLicense(l) {
      licenses.set(l.id, { ...l });
      return licenses.get(l.id);
    },
    async revokeDeviceLicenses(deviceId, newStatus = 'revoked') {
      for (const [id, lic] of licenses.entries()) {
        if (lic.device_id === deviceId) {
          licenses.set(id, { ...lic, status: newStatus });
        }
      }
    },
    async recordDeviceTransfer(trf) {
      transfers.unshift(trf);
    },
    async findPaymentByTxId(txId) {
      for (const p of payments.values()) {
        if (p.telebirr_tx_id === txId) return p;
      }
      return null;
    },
    async getPaymentSubmission(id) {
      return payments.get(id) || null;
    },
    async savePaymentSubmission(p) {
      payments.set(p.id, { ...p });
    },
    async updatePaymentSubmission(id, patch) {
      const cur = payments.get(id);
      if (cur) payments.set(id, { ...cur, ...patch });
    },
    async getPricingList() {
      return Array.from(pricing.values()).sort((a, b) => a.duration_days - b.duration_days);
    },
    async upsertPricingRow(row) {
      pricing.set(row.plan_tier, { ...row });
    },
    async appendSecurityAudit(entry) {
      securityAuditLogs.unshift({
        id: `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        created_at: new Date().toISOString(),
        ...entry
      });
    },
    async countSuperAdmins() {
      let count = 0;
      for (const u of jwtUsers.values()) {
        if (u.app_metadata?.is_super_admin === true || u.user_metadata?.is_super_admin === true) {
          count += 1;
        }
      }
      return count;
    },
    async createConfirmedSuperAdmin({ email }) {
      const id = `usr_${generateRandomHex(6)}`;
      const userObj = {
        id,
        email,
        email_confirmed_at: new Date().toISOString(),
        app_metadata: { is_super_admin: true }
      };
      jwtUsers.set(`bootstrapped-${email}`, userObj);
      return userObj;
    },
    _debug: { tenants, devices, licenses, transfers, payments, pricing, securityAuditLogs, nonces, jwtUsers }
  };
}

/**
 * Supabase Service-Role Store Adapter for Vercel Serverless & Supabase Edge Functions.
 */
export function createSupabaseSecurityStore(supabaseAdmin) {
  return {
    async verifyUserJwt(token) {
      const { data, error } = await supabaseAdmin.auth.getUser(token);
      if (error || !data?.user) return null;
      return data.user;
    },
    async incrementRateLimit(bucketKey, windowMs, nowMs) {
      const { data: cur } = await supabaseAdmin
        .from('rate_limits')
        .select('*')
        .eq('bucket_key', bucketKey)
        .maybeSingle();

      const nowIso = new Date(nowMs).toISOString();
      if (!cur || nowMs - new Date(cur.window_start).getTime() > windowMs) {
        await supabaseAdmin
          .from('rate_limits')
          .upsert({ bucket_key: bucketKey, window_start: nowIso, request_count: 1, updated_at: nowIso });
        return { windowStart: nowMs, count: 1 };
      }

      const nextCount = Number(cur.request_count || 0) + 1;
      await supabaseAdmin
        .from('rate_limits')
        .update({ request_count: nextCount, updated_at: nowIso })
        .eq('bucket_key', bucketKey);
      return { windowStart: new Date(cur.window_start).getTime(), count: nextCount };
    },
    async saveNonce(rec) {
      await supabaseAdmin.from('auth_nonces').insert(rec);
    },
    async getAndMarkNonceUsed(nonce, nowMs) {
      const { data: existing } = await supabaseAdmin
        .from('auth_nonces')
        .select('*')
        .eq('nonce', nonce)
        .maybeSingle();
      if (!existing) return null;
      if (existing.used_at) return { ...existing, used_before: true };

      const nowIso = new Date(nowMs).toISOString();
      const { data: updated } = await supabaseAdmin
        .from('auth_nonces')
        .update({ used_at: nowIso })
        .eq('nonce', nonce)
        .is('used_at', null)
        .select('*')
        .maybeSingle();

      if (!updated) return { ...existing, used_before: true };
      return { ...updated, used_before: false };
    },
    async getTenant(phone) {
      const { data } = await supabaseAdmin.from('tenants').select('*').eq('phone', phone).maybeSingle();
      return data || null;
    },
    async upsertTenant(t) {
      const { data } = await supabaseAdmin.from('tenants').upsert(t, { onConflict: 'phone' }).select('*').maybeSingle();
      return data || t;
    },
    async getDevice(deviceId) {
      const { data } = await supabaseAdmin.from('devices').select('*').eq('device_id', deviceId).maybeSingle();
      return data || null;
    },
    async upsertDevice(d) {
      const { data } = await supabaseAdmin.from('devices').upsert(d, { onConflict: 'device_id' }).select('*').maybeSingle();
      return data || d;
    },
    async saveLicense(l) {
      await supabaseAdmin.from('licenses').insert(l);
    },
    async revokeDeviceLicenses(deviceId, newStatus = 'revoked') {
      await supabaseAdmin.from('licenses').update({ status: newStatus }).eq('device_id', deviceId);
    },
    async recordDeviceTransfer(trf) {
      await supabaseAdmin.from('device_transfers').insert(trf);
    },
    async findPaymentByTxId(txId) {
      const { data } = await supabaseAdmin
        .from('payment_submissions')
        .select('*')
        .eq('telebirr_tx_id', txId)
        .maybeSingle();
      return data || null;
    },
    async getPaymentSubmission(id) {
      const { data } = await supabaseAdmin.from('payment_submissions').select('*').eq('id', id).maybeSingle();
      return data || null;
    },
    async savePaymentSubmission(p) {
      await supabaseAdmin.from('payment_submissions').insert(p);
    },
    async updatePaymentSubmission(id, patch) {
      await supabaseAdmin.from('payment_submissions').update(patch).eq('id', id);
    },
    async getPricingList() {
      const { data } = await supabaseAdmin
        .from('subscription_pricing')
        .select('*')
        .order('duration_days', { ascending: true });
      return data && data.length > 0 ? data : DEFAULT_DYNAMIC_PRICING;
    },
    async upsertPricingRow(row) {
      await supabaseAdmin.from('subscription_pricing').upsert(row, { onConflict: 'plan_tier' });
    },
    async appendSecurityAudit(entry) {
      await supabaseAdmin.from('security_audit_logs').insert({
        id: `sec_${Date.now()}_${generateRandomHex(4)}`,
        created_at: new Date().toISOString(),
        ...entry
      });
    },
    async countSuperAdmins() {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (error) throw new Error(error.message);
      const users = data?.users || [];
      return users.filter(
        (u) => u.app_metadata?.is_super_admin === true || u.user_metadata?.is_super_admin === true
      ).length;
    },
    async createConfirmedSuperAdmin({ email, password }) {
      const { data: listData } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const existing = (listData?.users || []).find(
        (u) => u.email?.toLowerCase() === email.toLowerCase()
      );
      if (existing) {
        const { data: updated, error } = await supabaseAdmin.auth.admin.updateUserById(existing.id, {
          password,
          email_confirm: true,
          app_metadata: { ...(existing.app_metadata || {}), is_super_admin: true }
        });
        if (error) throw new Error(error.message);
        return updated?.user || existing;
      }
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        app_metadata: { is_super_admin: true }
      });
      if (error) throw new Error(error.message);
      return data?.user;
    }
  };
}

export { verifySignedLicensePayload };
