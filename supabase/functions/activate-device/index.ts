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
      shop_name: shopName,
      device_name: deviceName = 'Boutique Terminal',
      platform = 'web',
      public_key: publicKey = null,
      nonce,
      client_timestamp: clientTimestamp,
      latest_tx_timestamp: latestTxTimestamp = 0
    } = body;

    if (!deviceId || !tenantPhone) {
      return jsonResponse({ ok: false, code: 'MISSING_FIELDS', error: 'device_id and tenant_phone required.' }, 400);
    }

    const rl = await checkRateLimit(supabaseAdmin, 'activate-device', ip, deviceId, 20, 10);
    if (!rl.ok) return jsonResponse({ ok: false, code: rl.code, error: rl.error }, rl.status);

    const nCheck = await consumeNonce(supabaseAdmin, nonce, 'activation', deviceId, ip);
    if (!nCheck.ok) return jsonResponse({ ok: false, code: nCheck.code, error: nCheck.error }, nCheck.status);

    const { data: existingDevice } = await supabaseAdmin
      .from('devices')
      .select('*')
      .eq('device_id', deviceId)
      .maybeSingle();

    const clock = validateTimestamp(clientTimestamp, existingDevice?.last_verified_at, latestTxTimestamp);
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

    const { data: existingTenant } = await supabaseAdmin
      .from('tenants')
      .select('*')
      .eq('phone', tenantPhone)
      .maybeSingle();

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const tenant =
      existingTenant ||
      (
        await supabaseAdmin
          .from('tenants')
          .upsert({
            phone: tenantPhone,
            shop_name: shopName || 'My Boutique',
            status: 'trial_active',
            plan_tier: 'trial',
            trial_started_at: nowIso,
            trial_ends_at: new Date(nowMs + 7 * 86_400_000).toISOString()
          })
          .select('*')
          .single()
      ).data;

    if (tenant?.is_blocked) {
      return jsonResponse({ ok: false, code: 'TENANT_BLOCKED', error: tenant.block_reason || 'Blocked' }, 403);
    }

    const isPaid = tenant?.status === 'active_paid';
    const expiresAtIso =
      isPaid && tenant?.subscription_ends_at
        ? tenant.subscription_ends_at
        : tenant?.trial_ends_at || new Date(nowMs + 7 * 86_400_000).toISOString();
    const effectiveStatus = new Date(expiresAtIso).getTime() <= nowMs ? 'expired' : isPaid ? 'active' : 'trial';

    await supabaseAdmin.from('devices').upsert(
      {
        device_id: deviceId,
        tenant_phone: tenantPhone,
        owner_user_id: tenant?.owner_user_id || null,
        shop_name: tenant?.shop_name || shopName || 'Boutique Store',
        device_name: deviceName,
        platform,
        public_key: publicKey,
        status: effectiveStatus,
        plan_tier: tenant?.plan_tier || 'trial',
        last_seen_at: nowIso,
        last_verified_at: nowIso,
        latest_tx_timestamp: Math.max(Number(latestTxTimestamp) || 0, existingDevice?.latest_tx_timestamp || 0)
      },
      { onConflict: 'device_id' }
    );

    const licenseId = `lic_${randomHex(8)}`;
    const payload = {
      license_id: licenseId,
      device_id: deviceId,
      tenant_phone: tenantPhone,
      shop_name: tenant?.shop_name || shopName || 'Boutique Store',
      plan_tier: tenant?.plan_tier || 'trial',
      status: effectiveStatus,
      issued_at: nowIso,
      expires_at: expiresAtIso,
      last_verified_at: nowIso,
      latest_tx_timestamp: Math.max(Number(latestTxTimestamp) || 0, existingDevice?.latest_tx_timestamp || 0),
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

    await auditSecurityEvent(supabaseAdmin, {
      event_type: 'DEVICE_ACTIVATED',
      severity: 'info',
      tenant_phone: tenantPhone,
      device_id: deviceId,
      ip_address: ip,
      details: { status: effectiveStatus, plan_tier: payload.plan_tier }
    });

    return jsonResponse({ ok: true, license: envelope, server_time: nowIso });
  } catch (err) {
    return jsonResponse({ ok: false, error: (err as Error).message }, 500);
  }
});
