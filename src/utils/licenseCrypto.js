/**
 * Asymmetric Cryptographic License Verification & Canonical Serialization (ECDSA P-256 / ES256)
 *
 * SECURITY INVARIANT:
 * - Only the PUBLIC verification key is embedded in client builds.
 * - The corresponding PRIVATE signing key (LICENSE_SIGNING_PRIVATE_KEY) resides strictly
 *   on Supabase Edge Functions / Vercel Serverless secrets.
 * - Any local modification to IndexedDB/localStorage license JSON breaks the ECDSA signature
 *   and triggers immediate offline lockout + security audit event.
 */

export const DEFAULT_LICENSE_PUBLIC_KEY_JWK = {
  kty: 'EC',
  crv: 'P-256',
  x: '34zSmjVN3xpYyBHTcOm4UaXRKtsnYXdr9zs2MGdK4WQ',
  y: '390C9fe4nzNN2NMdqHayH7DXXBRzmjauecTOjAhuBAI',
  ext: true,
  key_ops: ['verify']
};

export const CLOCK_DRIFT_TOLERANCE_MS = 45_000;

function getSubtleCrypto() {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto.subtle;
  }
  return null;
}

export function getPublicKeyJwk(overridePublicKey = null) {
  if (overridePublicKey) {
    return typeof overridePublicKey === 'string'
      ? JSON.parse(overridePublicKey)
      : overridePublicKey;
  }
  try {
    const envPub = import.meta?.env?.VITE_LICENSE_PUBLIC_KEY;
    if (envPub) {
      return typeof envPub === 'string' ? JSON.parse(envPub) : envPub;
    }
  } catch {}
  return DEFAULT_LICENSE_PUBLIC_KEY_JWK;
}

/**
 * Deterministic canonical JSON stringify (sorted keys recursively) so signature checks
 * are invariant across serializer key order.
 */
export function canonicalizeLicensePayload(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalizeLicensePayload(v)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${canonicalizeLicensePayload(value[k])}`)
    .join(',')}}`;
}

export function base64UrlToUint8Array(b64u) {
  const b64 = String(b64u || '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const padded = b64 + '==='.slice((b64.length + 3) % 4);
  if (typeof atob === 'function') {
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }
  return Uint8Array.from(Buffer.from(padded, 'base64'));
}

export function uint8ArrayToBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(bin)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Verify a server-signed license envelope (`{ payload, signature, signing_key_id }`)
 * against the embedded ECDSA P-256 public key + device binding + clock monotonicity.
 */
export async function verifySignedLicensePayload(
  envelope,
  {
    expectedDeviceId = null,
    latestTxTimestamp = 0,
    nowMs = Date.now(),
    publicKeyJwk = null
  } = {}
) {
  if (!envelope || typeof envelope !== 'object' || !envelope.payload || !envelope.signature) {
    return {
      valid: false,
      reason: 'MISSING_SIGNATURE',
      tampered: true,
      message: 'Signed license envelope is missing or corrupted.'
    };
  }

  const subtle = getSubtleCrypto();
  if (!subtle) {
    return {
      valid: false,
      reason: 'CRYPTO_UNAVAILABLE',
      tampered: false,
      message: 'WebCrypto API unavailable on this device.'
    };
  }

  try {
    const jwk = getPublicKeyJwk(publicKeyJwk);
    const verifyKey = await subtle.importKey(
      'jwk',
      jwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );

    const canonical = canonicalizeLicensePayload(envelope.payload);
    const dataBytes = new TextEncoder().encode(canonical);
    const sigBytes = base64UrlToUint8Array(envelope.signature);

    const isSigValid = await subtle.verify(
      { name: 'ECDSA', hash: { name: 'SHA-256' } },
      verifyKey,
      sigBytes,
      dataBytes
    );

    if (!isSigValid) {
      return {
        valid: false,
        reason: 'SIGNATURE_TAMPER_DETECTED',
        tampered: true,
        message: 'License signature check failed — unauthorized modification detected.'
      };
    }

    const p = envelope.payload;

    if (expectedDeviceId && p.device_id && p.device_id !== expectedDeviceId) {
      return {
        valid: false,
        reason: 'DEVICE_MISMATCH',
        tampered: true,
        message: 'License belongs to a different physical device.'
      };
    }

    if (p.status === 'revoked' || p.status === 'deactivated' || p.status === 'transferred') {
      return {
        valid: false,
        reason: 'LICENSE_REVOKED',
        tampered: false,
        message: `Device license status is "${p.status}".`
      };
    }

    const lastVerifiedMs = p.last_verified_at ? new Date(p.last_verified_at).getTime() : 0;
    const latestValidFloor = Math.max(
      lastVerifiedMs,
      Number(latestTxTimestamp) || 0,
      Number(p.latest_tx_timestamp) || 0
    );

    if (latestValidFloor > 0 && nowMs < latestValidFloor - CLOCK_DRIFT_TOLERANCE_MS) {
      return {
        valid: false,
        reason: 'CLOCK_TAMPERED',
        tampered: true,
        message: 'System clock moved backward past last verified server/transaction timestamp.'
      };
    }

    const expiresAtMs = p.expires_at ? new Date(p.expires_at).getTime() : 0;
    if (!expiresAtMs || nowMs > expiresAtMs) {
      return {
        valid: false,
        reason: 'LICENSE_EXPIRED',
        tampered: false,
        expired: true,
        message: 'Device license has expired. Renew via Telebirr to continue.'
      };
    }

    return {
      valid: true,
      payload: p,
      expiresAtMs,
      lastVerifiedMs
    };
  } catch (err) {
    return {
      valid: false,
      reason: 'SIGNATURE_VERIFY_ERROR',
      tampered: true,
      message: err?.message || 'License verification error'
    };
  }
}
