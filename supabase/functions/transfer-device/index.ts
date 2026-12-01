import {
  CORS_HEADERS,
  auditSecurityEvent,
  checkRateLimit,
  consumeNonce,
  getIpFromRequest,
  getSupabaseAdmin,
  jsonResponse,
  randomHex,
  signLicensePayload,
  verifySuperAdmin
} from '../_shared/security.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  try {
    const body = await req.json().catch(() => ({}));
    const ip = getIpFromRequest(req);
    const supabaseAdmin = getSupabaseAdmin();
    const {
      tenant_phone: tenantPhone,
      from_device_id: fromDeviceId,
      to_device_id: toDeviceId,
      to_device_name: toDeviceName = 'Replacement Boutique Terminal',
      to_platform: toPlatform = 'web',
      to_public_key: toPublicKey = null,
      initiated_by: initiatedBy = 'owner',
      reason = 'Hardware replacement transfer',
      nonce
    } = body;

    if (!tenantPhone || !fromDeviceId || !toDeviceId) {
      return jsonResponse({ ok: false, code: 'MISSING_FIELDS', error: 'tenant_phone, from_device_id, to_device_id required.' }, 400);
    }

    const rl = await checkRateLimit(supabaseAdmin, 'transfer-device', ip, fromDeviceId, 15, 10);
    if (!rl.ok) return jsonResponse({ ok: false, code: rl.code, error: rl.error }, rl.status);

    if (initiatedBy === 'super_admin') {
      const admin = await verifySuperAdmin(req, supabaseAdmin, ip);
      if (!admin.ok) return jsonResponse({ ok: false, code: admin.code, error: admin.error }, admin.status);
    } else {
      const nCheck = await consumeNonce(supabaseAdmin, nonce, 'transfer', fromDeviceId, ip);
      if (!nCheck.ok) return jsonResponse({ ok: false, code: nCheck.code, error: nCheck.error }, nCheck.status);
    }

    const { data: tenant } = await supabaseAdmin.from('tenants').select('*').eq('phone', tenantPhone).maybeSingle();
    const { data: fromDevice } = await supabaseAdmin.from('devices').select('*').eq('device_id', fromDeviceId).maybeSingle();

    if (!tenant || !fromDevice || fromDevice.tenant_phone !== tenantPhone) {
      return jsonResponse({ ok: false, code: 'SOURCE_DEVICE_NOT_FOUND', error: 'Source device not found.' }, 404);
    }

    const nowIso = new Date().toISOString();
    await supabaseAdmin.from('devices').update({ status: 'transferred', updated_at: nowIso }).eq('device_id', fromDeviceId);
    await supabaseAdmin.from('licenses').update({ status: 'transferred' }).eq('device_id', fromDeviceId);

    const newStatus = tenant.status === 'active_paid' ? 'active' : 'trial';
    const expiresAtIso =
      newStatus === 'active' && tenant.subscription_ends_at
        ? tenant.subscription_ends_at
        : tenant.trial_ends_at || new Date(Date.now() + 7 * 86_400_000).toISOString();

    await supabaseAdmin.from('devices').upsert({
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

    const licenseId = `lic_${randomHex(8)}`;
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

    const envelope = await signLicensePayload(payload);
    await supabaseAdmin.from('licenses').insert({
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

    await supabaseAdmin.from('device_transfers').insert({
      tenant_phone: tenantPhone,
      owner_user_id: tenant.owner_user_id || null,
      from_device_id: fromDeviceId,
      to_device_id: toDeviceId,
      initiated_by: initiatedBy,
      reason,
      created_at: nowIso
    });

    await auditSecurityEvent(supabaseAdmin, {
      event_type: 'DEVICE_TRANSFERRED',
      severity: 'info',
      tenant_phone: tenantPhone,
      device_id: toDeviceId,
      ip_address: ip,
      details: { from_device_id: fromDeviceId, to_device_id: toDeviceId, initiated_by: initiatedBy, reason }
    });

    return jsonResponse({ ok: true, revoked_device_id: fromDeviceId, new_device_id: toDeviceId, license: envelope });
  } catch (err) {
    return jsonResponse({ ok: false, error: (err as Error).message }, 500);
  }
});
