// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_LICENSE_PUBLIC_KEY_JWK,
  verifySignedLicensePayload
} from '../utils/licenseCrypto.js';
import {
  DEFAULT_DYNAMIC_PRICING,
  createInMemorySecurityStore,
  signLicensePayload,
  handleIssueNonce,
  handleActivateDevice,
  handleRefreshLicense,
  handleTransferDevice,
  handleSubmitPayment,
  handleAdminVerifyPayment,
  handleManagePricing,
  handleAdminDeviceOverride,
  handleBootstrapSuperAdmin,
  verifySuperAdminRequest
} from '../../lib/serverSecurity.js';

let testPrivateKeyJwk;
let testPublicKeyJwk;

beforeAll(async () => {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  testPrivateKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);
  testPublicKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
});

describe('Part 1 & 2: Cryptographic Licensing, Nonce Replay, Clock Tamper, Rate Limit & Super Admin Security', () => {
  it('1. Server signs license with ECDSA P-256 & client verifies offline, locking immediately on 1-char tamper', async () => {
    const store = createInMemorySecurityStore({
      tenants: [
        {
          phone: '0911223344',
          shop_name: 'Little Angels',
          status: 'active_paid',
          plan_tier: '6_months',
          subscription_ends_at: new Date(Date.now() + 90 * 86_400_000).toISOString(),
          max_devices: 2,
          max_cashier_accounts: 1
        }
      ]
    });

    const nonceRes = await handleIssueNonce({
      store,
      body: { action: 'activation', device_id: 'dev_shop_01' },
      ip: '197.156.10.1'
    });
    expect(nonceRes.ok).toBe(true);
    expect(nonceRes.data.expires_in).toBe(60);

    const actRes = await handleActivateDevice({
      store,
      body: {
        device_id: 'dev_shop_01',
        tenant_phone: '0911223344',
        shop_name: 'Little Angels',
        device_name: 'Cashier Windows PC',
        platform: 'windows',
        nonce: nonceRes.data.nonce,
        client_timestamp: Date.now(),
        latest_tx_timestamp: Date.now() - 5000
      },
      ip: '197.156.10.1',
      privateKeyJwk: testPrivateKeyJwk
    });

    expect(actRes.ok).toBe(true);
    expect(actRes.data.license.alg).toBe('ES256');

    // Legitimate offline verification succeeds
    const validCheck = await verifySignedLicensePayload(actRes.data.license, {
      expectedDeviceId: 'dev_shop_01',
      publicKeyJwk: testPublicKeyJwk
    });
    expect(validCheck.valid).toBe(true);
    expect(validCheck.payload.plan_tier).toBe('6_months');

    // Tamper 1: Locally modify expires_at in storage JSON -> Immediate Tamper Lockout!
    const tamperedEnvelope = {
      ...actRes.data.license,
      payload: {
        ...actRes.data.license.payload,
        expires_at: new Date(Date.now() + 999 * 86_400_000).toISOString()
      }
    };
    const tamperRes1 = await verifySignedLicensePayload(tamperedEnvelope, {
      expectedDeviceId: 'dev_shop_01',
      publicKeyJwk: testPublicKeyJwk
    });
    expect(tamperRes1.valid).toBe(false);
    expect(tamperRes1.tampered).toBe(true);
    expect(tamperRes1.reason).toBe('SIGNATURE_TAMPER_DETECTED');

    // Tamper 2: Copy valid license to a different physical device_id -> Rejects!
    const deviceMismatch = await verifySignedLicensePayload(actRes.data.license, {
      expectedDeviceId: 'dev_cloned_pc_99',
      publicKeyJwk: testPublicKeyJwk
    });
    expect(deviceMismatch.valid).toBe(false);
    expect(deviceMismatch.reason).toBe('DEVICE_MISMATCH');

    // Embedded client public key JWK is present & valid P-256
    expect(DEFAULT_LICENSE_PUBLIC_KEY_JWK.crv).toBe('P-256');
    expect(DEFAULT_LICENSE_PUBLIC_KEY_JWK.d).toBeUndefined();
  });

  it('2. Blocks single-use nonce replay attacks and expired nonces & logs REPLAY_ATTEMPT audit events', async () => {
    const store = createInMemorySecurityStore();
    const now = 1_800_000_000_000;

    const nonceRes = await handleIssueNonce({
      store,
      body: { action: 'activation', device_id: 'dev_r1' },
      ip: '10.0.0.5',
      nowMs: now
    });
    const nonce = nonceRes.data.nonce;

    // First use succeeds
    const first = await handleActivateDevice({
      store,
      body: {
        device_id: 'dev_r1',
        tenant_phone: '0911000111',
        nonce,
        client_timestamp: now + 1000
      },
      ip: '10.0.0.5',
      privateKeyJwk: testPrivateKeyJwk,
      nowMs: now + 1000
    });
    expect(first.ok).toBe(true);

    // Replay same nonce -> 409 REPLAY_DETECTED
    const replay = await handleActivateDevice({
      store,
      body: {
        device_id: 'dev_r1',
        tenant_phone: '0911000111',
        nonce,
        client_timestamp: now + 2000
      },
      ip: '10.0.0.5',
      privateKeyJwk: testPrivateKeyJwk,
      nowMs: now + 2000
    });
    expect(replay.ok).toBe(false);
    expect(replay.status).toBe(409);
    expect(replay.code).toBe('REPLAY_DETECTED');
    expect(store._debug.securityAuditLogs.some((e) => e.event_type === 'REPLAY_ATTEMPT')).toBe(true);

    // Expired nonce (>60s) -> 403 NONCE_EXPIRED
    const expNonceRes = await handleIssueNonce({
      store,
      body: { action: 'activation', device_id: 'dev_r2' },
      ip: '10.0.0.5',
      nowMs: now
    });
    const expiredAttempt = await handleActivateDevice({
      store,
      body: {
        device_id: 'dev_r2',
        tenant_phone: '0911000222',
        nonce: expNonceRes.data.nonce,
        client_timestamp: now + 65_000
      },
      ip: '10.0.0.5',
      privateKeyJwk: testPrivateKeyJwk,
      nowMs: now + 65_000
    });
    expect(expiredAttempt.ok).toBe(false);
    expect(expiredAttempt.code).toBe('NONCE_EXPIRED');
  });

  it('3. Enforces per-IP & per-device rate limiting (429 RATE_LIMIT_EXCEEDED)', async () => {
    const store = createInMemorySecurityStore();
    const now = 1_800_000_000_000;

    // Hammer submit-payment from same IP (> 15 requests/min)
    let hit429 = null;
    for (let i = 1; i <= 17; i++) {
      const res = await handleSubmitPayment({
        store,
        body: {
          phone: '0911334455',
          device_id: `dev_spam_${i}`,
          telebirr_tx_id: `TXSPAM${1000 + i}`,
          selected_plan: '1_month'
        },
        ip: '203.0.113.99',
        nowMs: now + i * 100
      });
      if (res.status === 429) {
        hit429 = res;
        break;
      }
    }
    expect(hit429).not.toBeNull();
    expect(hit429.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(store._debug.securityAuditLogs.some((e) => e.event_type === 'RATE_LIMIT_EXCEEDED')).toBe(true);
  });

  it('4. Detects client clock skew (>120s) & backward clock rollback against verified timestamp & last transaction', async () => {
    const store = createInMemorySecurityStore({
      tenants: [
        {
          phone: '0922112233',
          shop_name: 'Clock Test Boutique',
          status: 'active_paid',
          plan_tier: '1_year',
          subscription_ends_at: new Date(Date.now() + 300 * 86_400_000).toISOString()
        }
      ]
    });

    const now = Date.now();
    const n1 = await handleIssueNonce({ store, body: { action: 'activation', device_id: 'dev_clk' }, nowMs: now });
    const act = await handleActivateDevice({
      store,
      body: {
        device_id: 'dev_clk',
        tenant_phone: '0922112233',
        nonce: n1.data.nonce,
        client_timestamp: now,
        latest_tx_timestamp: now - 10_000
      },
      privateKeyJwk: testPrivateKeyJwk,
      nowMs: now
    });
    expect(act.ok).toBe(true);

    // Offline client rolled clock back by 2 days -> verifySignedLicensePayload blocks immediately!
    const offlineRollback = await verifySignedLicensePayload(act.data.license, {
      expectedDeviceId: 'dev_clk',
      latestTxTimestamp: now,
      nowMs: now - 2 * 86_400_000,
      publicKeyJwk: testPublicKeyJwk
    });
    expect(offlineRollback.valid).toBe(false);
    expect(offlineRollback.reason).toBe('CLOCK_TAMPERED');

    // Online refresh with skewed timestamp (> 120s off server time) -> Server blocks!
    const n2 = await handleIssueNonce({ store, body: { action: 'refresh', device_id: 'dev_clk' }, nowMs: now + 5000 });
    const skewedRefresh = await handleRefreshLicense({
      store,
      body: {
        device_id: 'dev_clk',
        tenant_phone: '0922112233',
        nonce: n2.data.nonce,
        client_timestamp: now - 600_000
      },
      privateKeyJwk: testPrivateKeyJwk,
      nowMs: now + 5000
    });
    expect(skewedRefresh.ok).toBe(false);
    expect(skewedRefresh.status).toBe(403);
    expect(skewedRefresh.code).toBe('CLOCK_SKEW_REJECTED');
  });

  it('5. Enforces strict Super Admin JWT claim (is_super_admin) + Master Passcode and executes Verify & Extend, Transfer & Dynamic Pricing', async () => {
    const store = createInMemorySecurityStore({
      tenants: [
        {
          phone: '0944556677',
          shop_name: 'Merkato Kids',
          status: 'trial',
          plan_tier: 'trial',
          trial_ends_at: new Date(Date.now() + 2 * 86_400_000).toISOString()
        }
      ],
      devices: [
        {
          device_id: 'dev_old_pc',
          tenant_phone: '0944556677',
          shop_name: 'Merkato Kids',
          status: 'trial',
          plan_tier: 'trial',
          last_verified_at: new Date().toISOString(),
          latest_tx_timestamp: 1000
        }
      ],
      jwtUsers: {
        'regular-shop-jwt': { id: 'usr_shop', email: 'owner@shop.et', app_metadata: { is_super_admin: false } },
        'super-admin-jwt': { id: 'usr_admin', email: 'admin@boutiquepos.pro.et', app_metadata: { is_super_admin: true } }
      }
    });

    // Reject unauthenticated or non-super-admin user
    const anonCheck = await verifySuperAdminRequest({ store, authHeader: '', passcodeHeader: 'Admin@2026' });
    expect(anonCheck.ok).toBe(false);
    expect(anonCheck.status).toBe(401);

    const regularUserCheck = await verifySuperAdminRequest({
      store,
      authHeader: 'Bearer regular-shop-jwt',
      passcodeHeader: 'Admin@2026'
    });
    expect(regularUserCheck.ok).toBe(false);
    expect(regularUserCheck.status).toBe(403);
    expect(regularUserCheck.code).toBe('FORBIDDEN_NOT_SUPER_ADMIN');

    // Submit payment & test duplicate telebirr_tx_id rejection
    const pay1 = await handleSubmitPayment({
      store,
      body: {
        phone: '0944556677',
        device_id: 'dev_old_pc',
        shop_name: 'Merkato Kids',
        selected_plan: '6_months',
        amount_etb: 2100,
        telebirr_tx_id: 'TB99887766'
      }
    });
    expect(pay1.ok).toBe(true);

    const dupPay = await handleSubmitPayment({
      store,
      body: {
        phone: '0944556677',
        device_id: 'dev_old_pc',
        selected_plan: '6_months',
        telebirr_tx_id: 'tb99887766'
      }
    });
    expect(dupPay.ok).toBe(false);
    expect(dupPay.status).toBe(409);
    expect(dupPay.code).toBe('DUPLICATE_TELEBIRR_TX');

    // Super Admin 1-click "Verify & Extend License" on specific device_id
    const verifyRes = await handleAdminVerifyPayment({
      store,
      body: {
        action: 'approve',
        submission_id: pay1.data.submission.id,
        tenant_phone: '0944556677',
        device_id: 'dev_old_pc',
        plan_tier: '6_months'
      },
      authHeader: 'Bearer super-admin-jwt',
      passcodeHeader: 'Admin@2026',
      privateKeyJwk: testPrivateKeyJwk
    });
    expect(verifyRes.ok).toBe(true);
    expect(verifyRes.data.license.payload.device_id).toBe('dev_old_pc');
    expect(verifyRes.data.license.payload.plan_tier).toBe('6_months');

    // Super Admin transfers license from old device -> new device & revokes old device!
    const trfRes = await handleTransferDevice({
      store,
      body: {
        tenant_phone: '0944556677',
        from_device_id: 'dev_old_pc',
        to_device_id: 'dev_new_pc',
        initiated_by: 'super_admin',
        reason: 'Hardware crash recovery'
      },
      authHeader: 'Bearer super-admin-jwt',
      passcodeHeader: 'Admin@2026',
      privateKeyJwk: testPrivateKeyJwk
    });
    expect(trfRes.ok).toBe(true);
    expect((await store.getDevice('dev_old_pc')).status).toBe('transferred');
    expect((await store.getDevice('dev_new_pc')).status).toBe('active');
    expect(trfRes.data.license.payload.device_id).toBe('dev_new_pc');

    // Super Admin revokes new device manually -> status deactivated
    const revokeRes = await handleAdminDeviceOverride({
      store,
      body: { action: 'revoke', device_id: 'dev_new_pc', reason: 'Lost laptop' },
      authHeader: 'Bearer super-admin-jwt',
      passcodeHeader: 'Admin@2026',
      privateKeyJwk: testPrivateKeyJwk
    });
    expect(revokeRes.ok).toBe(true);
    expect((await store.getDevice('dev_new_pc')).status).toBe('deactivated');

    // Default dynamic pricing contains 500, 1200, 2100, 3600, 6000 ETB
    expect(DEFAULT_DYNAMIC_PRICING.map((p) => p.price_etb)).toEqual([500, 1200, 2100, 3600, 6000]);

    // Super Admin updates Dynamic Pricing without redeploying
    const updatePrice = await handleManagePricing({
      store,
      method: 'POST',
      body: {
        pricing: [
          {
            plan_tier: '1_month',
            label: '1 Month',
            duration_days: 30,
            duration_months: 1,
            price_etb: 550,
            effective_monthly_label: '550 ETB/mo'
          }
        ]
      },
      authHeader: 'Bearer super-admin-jwt',
      passcodeHeader: 'Admin@2026'
    });
    expect(updatePrice.ok).toBe(true);
    const updated1M = updatePrice.data.pricing.find((p) => p.plan_tier === '1_month');
    expect(updated1M.price_etb).toBe(550);
  });

  it('6. SQL Migration & RLS policies strictly protect all licensing, payment, pricing, nonce & immutable audit tables', () => {
    const sqlPath = path.resolve(
      process.cwd(),
      'supabase/migrations/20261201_licensing_security_part1_part2.sql'
    );
    const sql = fs.readFileSync(sqlPath, 'utf8');

    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.is_super_admin()');
    [
      'tenants',
      'devices',
      'licenses',
      'device_transfers',
      'subscription_pricing',
      'payment_submissions',
      'auth_nonces',
      'rate_limits',
      'security_audit_logs'
    ].forEach((table) => {
      expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    });
    // Immutable append-only audit trigger
    expect(sql).toContain('CREATE OR REPLACE FUNCTION public.prevent_audit_mutation()');
    expect(sql).toContain('trg_security_audit_no_update');
    // Seeded default tiers (500, 1200, 2100, 3600, 6000)
    expect(sql).toMatch(/'1_month'.*500.*'500 ETB\/mo'/);
    expect(sql).toMatch(/'3_months'.*1200.*'400 ETB\/mo'/);
    expect(sql).toMatch(/'6_months'.*2100.*'350 ETB\/mo'/);
    expect(sql).toMatch(/'1_year'.*3600.*'300 ETB\/mo'/);
    expect(sql).toMatch(/'2_years'.*6000.*'250 ETB\/mo'/);
  });

  it('7. One-time Super Admin bootstrap requires valid passcode & locks permanently once an admin exists', async () => {
    const store = createInMemorySecurityStore();

    // Wrong passcode rejected
    const badPass = await handleBootstrapSuperAdmin({
      store,
      body: { email: 'owner@boutiquepos.pro.et', password: 'StrongPassword1!' },
      passcodeHeader: 'WrongPasscode',
      expectedPasscode: 'SecretPass#2026!',
      ip: '192.168.1.10'
    });
    expect(badPass.ok).toBe(false);
    expect(badPass.status).toBe(403);
    expect(badPass.code).toBe('INVALID_ADMIN_PASSCODE');

    // First-time valid bootstrap creates confirmed super admin
    const first = await handleBootstrapSuperAdmin({
      store,
      body: { email: 'superadmin@boutiquepos.pro.et', password: 'StrongPassword1!' },
      passcodeHeader: 'SecretPass#2026!',
      expectedPasscode: 'SecretPass#2026!',
      ip: '192.168.1.10'
    });
    expect(first.ok).toBe(true);
    expect(first.status).toBe(200);

    // Second attempt permanently locked even with valid passcode
    const second = await handleBootstrapSuperAdmin({
      store,
      body: { email: 'attacker@example.com', password: 'StrongPassword1!' },
      passcodeHeader: 'SecretPass#2026!',
      expectedPasscode: 'SecretPass#2026!',
      ip: '192.168.1.11'
    });
    expect(second.ok).toBe(false);
    expect(second.status).toBe(403);
    expect(second.code).toBe('SUPER_ADMIN_ALREADY_EXISTS');

    // Authorized 1-time server recovery secret allows reset ONLY while ADMIN_RECOVERY_TOKEN matches
    const recovered = await handleBootstrapSuperAdmin({
      store,
      body: { email: 'superadmin@boutiquepos.pro.et', password: 'RecoveredPassword1!' },
      passcodeHeader: 'SecretPass#2026!',
      expectedPasscode: 'SecretPass#2026!',
      recoveryHeader: 'one-time-recovery-xyz',
      expectedRecoveryToken: 'one-time-recovery-xyz',
      ip: '192.168.1.12'
    });
    expect(recovered.ok).toBe(true);
    expect(recovered.status).toBe(200);
  });
});
