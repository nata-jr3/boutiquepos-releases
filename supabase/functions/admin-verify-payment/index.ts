import {
  CORS_HEADERS,
  auditSecurityEvent,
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

    const admin = await verifySuperAdmin(req, supabaseAdmin, ip);
    if (!admin.ok) return jsonResponse({ ok: false, code: admin.code, error: admin.error }, admin.status);

    const {
      action = 'approve',
      submission_id: submissionId,
      tenant_phone: tenantPhone,
      device_id: targetDeviceId,
      plan_tier: planTier = '1_month',
      duration_days: durationDaysInput = null,
      rejection_reason: rejectionReason = 'Transaction ID could not be verified'
    } = body;

    const nowIso = new Date().toISOString();
    const { data: sub } = submissionId
      ? await supabaseAdmin.from('payment_submissions').select('*').eq('id', submissionId).maybeSingle()
      : { data: null };

    const resolvedPhone = tenantPhone || sub?.phone;
    const resolvedDeviceId = targetDeviceId || sub?.device_id;

    if (action === 'reject') {
      if (sub) {
        await supabaseAdmin
          .from('payment_submissions')
          .update({
            status: 'rejected',
            rejection_reason: rejectionReason,
            verified_by: admin.user.id,
            verified_at: nowIso,
            updated_at: nowIso
          })
          .eq('id', sub.id);
      }
      await auditSecurityEvent(supabaseAdmin, {
        event_type: 'PAYMENT_REJECTED',
        severity: 'info',
        tenant_phone: resolvedPhone,
        device_id: resolvedDeviceId,
        actor_user_id: admin.user.id,
        ip_address: ip,
        details: { submission_id: submissionId, reason: rejectionReason }
      });
      return jsonResponse({ ok: true, status: 'rejected' });
    }

    const { data: pRow } = await supabaseAdmin
      .from('subscription_pricing')
      .select('*')
      .eq('plan_tier', planTier)
      .maybeSingle();

    const days = Number(durationDaysInput) || pRow?.duration_days || 30;
    const { data: tenant } = await supabaseAdmin.from('tenants').select('*').eq('phone', resolvedPhone).maybeSingle();
    const baseMs = Math.max(
      Date.now(),
      tenant?.subscription_ends_at ? new Date(tenant.subscription_ends_at).getTime() : 0
    );
    const expiresAtIso = new Date(baseMs + days * 86_400_000).toISOString();

    if (tenant) {
      await supabaseAdmin
        .from('tenants')
        .update({
          status: 'active_paid',
          plan_tier: planTier,
          subscription_ends_at: expiresAtIso,
          has_used_first_month_discount: true,
          updated_at: nowIso
        })
        .eq('phone', resolvedPhone);
    }

    if (sub) {
      await supabaseAdmin
        .from('payment_submissions')
        .update({
          status: 'approved',
          verified_by: admin.user.id,
          verified_at: nowIso,
          updated_at: nowIso
        })
        .eq('id', sub.id);
    }

    let issuedEnvelope = null;
    if (resolvedDeviceId) {
      const { data: dev } = await supabaseAdmin.from('devices').select('*').eq('device_id', resolvedDeviceId).maybeSingle();
      await supabaseAdmin.from('devices').upsert({
        ...(dev || {}),
        device_id: resolvedDeviceId,
        tenant_phone: resolvedPhone,
        shop_name: tenant?.shop_name || dev?.shop_name || 'Boutique Store',
        status: 'active',
        plan_tier: planTier,
        last_verified_at: nowIso,
        updated_at: nowIso
      });

      const licenseId = `lic_${randomHex(8)}`;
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
      issuedEnvelope = await signLicensePayload(payload);
      await supabaseAdmin.from('licenses').insert({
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
        issued_by: admin.user.id
      });
    }

    await auditSecurityEvent(supabaseAdmin, {
      event_type: 'PAYMENT_APPROVED_LICENSE_EXTENDED',
      severity: 'info',
      tenant_phone: resolvedPhone,
      device_id: resolvedDeviceId,
      actor_user_id: admin.user.id,
      ip_address: ip,
      details: { plan_tier: planTier, days, expires_at: expiresAtIso, submission_id: submissionId }
    });

    return jsonResponse({ ok: true, status: 'approved', expires_at: expiresAtIso, license: issuedEnvelope });
  } catch (err) {
    return jsonResponse({ ok: false, error: (err as Error).message }, 500);
  }
});
