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
  validateTimestamp
} from '../_shared/security.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  try {
    const body = await req.json().catch(() => ({}));
    const ip = getIpFromRequest(req);
    const supabaseAdmin = getSupabaseAdmin();
    const {
      device_id: deviceId,
      tenant_phone: tenantPhone,
      nonce,
      client_timestamp: clientTimestamp,
      latest_tx_timestamp: latestTxTimestamp = 0
    } = body;

    if (!deviceId || !tenantPhone) {
      return jsonResponse({ ok: false, code: 'MISSING_FIELDS', error: 'device_id and tenant_phone required.' }, 400);
    }

    const rl = await checkRateLimit(supabaseAdmin, 'refresh-license', ip, deviceId, 30, 20);
    if (!rl.ok) return jsonResponse({ ok: false, code: rl.code, error: rl.error }, rl.status);

    const nCheck = await consumeNonce(supabaseAdmin, nonce, 'refresh', deviceId, ip);
    if (!nCheck.ok) return jsonResponse({ ok: false, code: nCheck.code, error: nCheck.error }, nCheck.status);

    const { data: device } = await supabaseAdmin
      .from('devices')
      .select('*')
      .eq('device_id', deviceId)
      .maybeSingle();

    if (!device || device.tenant_phone !== tenantPhone) {
      return jsonResponse({ ok: false, code: 'DEVICE_NOT_FOUND', error: 'Registered device not found.' }, 404);
    }
    if (device.status === 'deactivated' || device.status === 'transferred') {
      return jsonResponse({ ok: false, code: 'DEVICE_NOT_ACTIVE', error: `Device status: ${device.status}` }, 403);
    }

    const clock = validateTimestamp(clientTimestamp, device.last_verified_at, Math.max(Number(latestTxTimestamp) || 0, device.latest_tx_timestamp || 0));
    if (!clock.ok) {
      await auditSecurityEvent(supabaseAdmin, {
        event_type: clock.code,
        severity: 'critical',
        tenant_phone: tenantPhone,
        device_id: deviceId,
        ip_address: ip,
        details: { clientTimestamp, error: clock.error }
      });
      return jsonResponse({ ok: false, code: clock.code, error: clock.error }, clock.status);
    }

    const { data: tenant } = await supabaseAdmin.from('tenants').select('*').eq('phone', tenantPhone).maybeSingle();
    if (tenant?.is_blocked) {
      return jsonResponse({ ok: false, code: 'TENANT_BLOCKED', error: tenant.block_reason || 'Blocked' }, 403);
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const isPaid = tenant?.status === 'active_paid';
    const expiresAtIso =
      isPaid && tenant?.subscription_ends_at
        ? tenant.subscription_ends_at
        : tenant?.trial_ends_at || nowIso;
    const effectiveStatus = new Date(expiresAtIso).getTime() <= nowMs ? 'expired' : isPaid ? 'active' : 'trial';

    await supabaseAdmin
      .from('devices')
      .update({
        status: effectiveStatus,
        plan_tier: tenant?.plan_tier || device.plan_tier,
        last_seen_at: nowIso,
        last_verified_at: nowIso,
        latest_tx_timestamp: Math.max(Number(latestTxTimestamp) || 0, device.latest_tx_timestamp || 0)
      })
      .eq('device_id', deviceId);

    const licenseId = `lic_${randomHex(8)}`;
    const payload = {
      license_id: licenseId,
      device_id: deviceId,
      tenant_phone: tenantPhone,
      shop_name: tenant?.shop_name || device.shop_name,
      plan_tier: tenant?.plan_tier || device.plan_tier || 'trial',
      status: effectiveStatus,
      issued_at: nowIso,
      expires_at: expiresAtIso,
      last_verified_at: nowIso,
      latest_tx_timestamp: Math.max(Number(latestTxTimestamp) || 0, device.latest_tx_timestamp || 0),
      max_devices: tenant?.max_devices || 1,
      max_cashier_accounts: tenant?.max_cashier_accounts || 0
    };

    const envelope = await signLicensePayload(payload);
    await supabaseAdmin.from('licenses').insert({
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

    return jsonResponse({ ok: true, license: envelope, server_time: nowIso });
  } catch (err) {
    return jsonResponse({ ok: false, error: (err as Error).message }, 500);
  }
});
