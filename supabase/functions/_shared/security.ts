/**
 * Shared Supabase Edge Function Security & Licensing Core (Deno Runtime)
 * Mirrors lib/serverSecurity.js using Deno WebCrypto + @supabase/supabase-js service_role.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export const NONCE_TTL_MS = 60_000;
export const MAX_CLOCK_SKEW_MS = 120_000;

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-admin-passcode',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'Content-Type': 'application/json'
};

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });
}

export function getIpFromRequest(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

export function getSupabaseAdmin() {
  const url = Deno.env.get('SUPABASE_URL') || 'https://ljqtrzbqweuttlmczufv.supabase.co';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!serviceKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is missing in Edge Function secrets.');
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

export function canonicalizePayload(payload: Record<string, unknown>): string {
  const sortedKeys = Object.keys(payload || {}).sort();
  const normalized: Record<string, unknown> = {};
  for (const key of sortedKeys) {
    normalized[key] = payload[key];
  }
  return JSON.stringify(normalized);
}

export function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function randomHex(len = 16): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function signLicensePayload(payload: Record<string, unknown>, signingKeyId = 'ecdsa-p256-v1') {
  const raw = Deno.env.get('LICENSE_SIGNING_PRIVATE_KEY') || '';
  if (!raw) throw new Error('LICENSE_SIGNING_PRIVATE_KEY secret not set');
  const jwk = JSON.parse(raw);
  const key = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const canonical = canonicalizePayload(payload);
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(canonical)
  );
  return {
    alg: 'ES256',
    signing_key_id: signingKeyId,
    payload,
    signature: uint8ArrayToBase64Url(new Uint8Array(sig))
  };
}

export async function auditSecurityEvent(
  supabaseAdmin: ReturnType<typeof createClient>,
  entry: Record<string, unknown>
) {
  await supabaseAdmin.from('security_audit_logs').insert({
    created_at: new Date().toISOString(),
    ...entry
  });
}

export async function checkRateLimit(
  supabaseAdmin: ReturnType<typeof createClient>,
  endpoint: string,
  ip: string,
  deviceId: string | null,
  maxPerIp = 30,
  maxPerDevice = 20
) {
  const nowMs = Date.now();
  const windowMs = 60_000;
  const buckets = [{ key: `ip:${endpoint}:${ip}`, limit: maxPerIp }];
  if (deviceId) buckets.push({ key: `dev:${endpoint}:${deviceId}`, limit: maxPerDevice });

  for (const b of buckets) {
    const { data: cur } = await supabaseAdmin
      .from('rate_limits')
      .select('*')
      .eq('bucket_key', b.key)
      .maybeSingle();

    const nowIso = new Date(nowMs).toISOString();
    let count = 1;
    if (!cur || nowMs - new Date(cur.window_start).getTime() > windowMs) {
      await supabaseAdmin
        .from('rate_limits')
        .upsert({ bucket_key: b.key, window_start: nowIso, request_count: 1, updated_at: nowIso });
    } else {
      count = Number(cur.request_count || 0) + 1;
      await supabaseAdmin
        .from('rate_limits')
        .update({ request_count: count, updated_at: nowIso })
        .eq('bucket_key', b.key);
    }

    if (count > b.limit) {
      await auditSecurityEvent(supabaseAdmin, {
        event_type: 'RATE_LIMIT_EXCEEDED',
        severity: 'warning',
        device_id: deviceId,
        ip_address: ip,
        details: { endpoint, bucket: b.key, count, limit: b.limit }
      });
      return {
        ok: false,
        status: 429,
        code: 'RATE_LIMIT_EXCEEDED',
        error: 'Too many requests. Please wait a minute and retry.'
      };
    }
  }
  return { ok: true };
}

export async function consumeNonce(
  supabaseAdmin: ReturnType<typeof createClient>,
  nonce: string,
  expectedAction: string,
  deviceId: string | null,
  ip: string
) {
  if (!nonce) {
    return { ok: false, status: 400, code: 'NONCE_REQUIRED', error: 'Single-use nonce required.' };
  }
  const { data: existing } = await supabaseAdmin
    .from('auth_nonces')
    .select('*')
    .eq('nonce', nonce)
    .maybeSingle();

  if (!existing || existing.used_at) {
    await auditSecurityEvent(supabaseAdmin, {
      event_type: 'REPLAY_ATTEMPT',
      severity: 'critical',
      device_id: deviceId,
      ip_address: ip,
      details: { nonce, expectedAction, reason: existing ? 'Already consumed' : 'Unknown nonce' }
    });
    return {
      ok: false,
      status: 409,
      code: 'REPLAY_DETECTED',
      error: 'Security nonce is invalid or already used (replay blocked).'
    };
  }

  const nowIso = new Date().toISOString();
  const { data: updated } = await supabaseAdmin
    .from('auth_nonces')
    .update({ used_at: nowIso })
    .eq('nonce', nonce)
    .is('used_at', null)
    .select('*')
    .maybeSingle();

  if (!updated) {
    return { ok: false, status: 409, code: 'REPLAY_DETECTED', error: 'Concurrent nonce replay blocked.' };
  }

  if (new Date(updated.expires_at).getTime() < Date.now()) {
    return { ok: false, status: 403, code: 'NONCE_EXPIRED', error: 'Nonce expired (60s TTL).' };
  }
  if (expectedAction && updated.action !== expectedAction) {
    return { ok: false, status: 403, code: 'NONCE_ACTION_MISMATCH', error: 'Nonce action mismatch.' };
  }
  if (updated.device_id && deviceId && updated.device_id !== deviceId) {
    return { ok: false, status: 403, code: 'NONCE_DEVICE_MISMATCH', error: 'Nonce device mismatch.' };
  }
  return { ok: true };
}

export async function verifySuperAdmin(req: Request, supabaseAdmin: ReturnType<typeof createClient>, ip: string) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    await auditSecurityEvent(supabaseAdmin, {
      event_type: 'UNAUTHORIZED_ADMIN_ACCESS',
      severity: 'critical',
      ip_address: ip,
      details: { reason: 'Missing JWT' }
    });
    return { ok: false, status: 401, code: 'ADMIN_AUTH_REQUIRED', error: 'Super Admin JWT required.' };
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  const user = data?.user;
  const isSuper = Boolean(
    user &&
      (user.app_metadata?.is_super_admin === true ||
        user.user_metadata?.is_super_admin === true)
  );

  if (error || !user || !isSuper) {
    await auditSecurityEvent(supabaseAdmin, {
      event_type: 'UNAUTHORIZED_ADMIN_ACCESS',
      severity: 'critical',
      actor_user_id: user?.id || null,
      ip_address: ip,
      details: { reason: 'Missing is_super_admin JWT claim', email: user?.email || null }
    });
    return { ok: false, status: 403, code: 'FORBIDDEN_NOT_SUPER_ADMIN', error: 'is_super_admin claim required.' };
  }

  const expectedPasscode = Deno.env.get('ADMIN_MASTER_PASSCODE') || 'Admin@2026';
  const providedPass = (req.headers.get('x-admin-passcode') || '').trim();
  if (expectedPasscode && providedPass !== expectedPasscode) {
    await auditSecurityEvent(supabaseAdmin, {
      event_type: 'UNAUTHORIZED_ADMIN_ACCESS',
      severity: 'warning',
      actor_user_id: user.id,
      ip_address: ip,
      details: { reason: 'Invalid secondary passcode' }
    });
    return { ok: false, status: 403, code: 'INVALID_ADMIN_PASSCODE', error: 'Invalid Master Admin Passcode.' };
  }

  return { ok: true, user };
}

export function validateTimestamp(clientTimestamp: unknown, lastVerifiedAt?: string | null, latestTxTimestamp = 0) {
  const nowMs = Date.now();
  const parsed = Number(clientTimestamp);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { ok: false, status: 400, code: 'INVALID_CLIENT_TIMESTAMP', error: 'Valid client_timestamp required.' };
  }
  if (Math.abs(nowMs - parsed) > MAX_CLOCK_SKEW_MS) {
    return {
      ok: false,
      status: 403,
      code: 'CLOCK_TAMPER_DETECTED',
      error: 'Clock skew exceeds 120s tolerance.'
    };
  }
  if (lastVerifiedAt && parsed + MAX_CLOCK_SKEW_MS < new Date(lastVerifiedAt).getTime()) {
    return { ok: false, status: 403, code: 'CLOCK_ROLLBACK_DETECTED', error: 'Clock rollback detected.' };
  }
  if (latestTxTimestamp && parsed + MAX_CLOCK_SKEW_MS < Number(latestTxTimestamp)) {
    return { ok: false, status: 403, code: 'CLOCK_BEHIND_LAST_TX', error: 'Clock behind latest transaction.' };
  }
  return { ok: true };
}
