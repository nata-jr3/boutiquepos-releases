import {
  CORS_HEADERS,
  auditSecurityEvent,
  checkRateLimit,
  getIpFromRequest,
  getSupabaseAdmin,
  jsonResponse,
  randomHex
} from '../_shared/security.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  try {
    const body = await req.json().catch(() => ({}));
    const ip = getIpFromRequest(req);
    const supabaseAdmin = getSupabaseAdmin();
    const {
      phone,
      device_id: deviceId = null,
      shop_name: shopName = 'My Boutique',
      selected_plan: selectedPlan = '1_month',
      amount_etb: amountEtb,
      telebirr_tx_id: telebirrTxId,
      payer_phone: payerPhone = phone
    } = body;

    const cleanTx = String(telebirrTxId || '').trim().toUpperCase();
    if (!phone || !cleanTx || cleanTx.length < 4) {
      return jsonResponse({ ok: false, code: 'INVALID_TX_ID', error: 'Valid phone and Telebirr TX ID required.' }, 400);
    }

    const rl = await checkRateLimit(supabaseAdmin, 'submit-payment', ip, deviceId, 15, 10);
    if (!rl.ok) return jsonResponse({ ok: false, code: rl.code, error: rl.error }, rl.status);

    const { data: dup } = await supabaseAdmin
      .from('payment_submissions')
      .select('id, status')
      .eq('telebirr_tx_id', cleanTx)
      .maybeSingle();

    if (dup) {
      await auditSecurityEvent(supabaseAdmin, {
        event_type: 'DUPLICATE_TELEBIRR_TX',
        severity: 'warning',
        tenant_phone: phone,
        device_id: deviceId,
        ip_address: ip,
        details: { telebirr_tx_id: cleanTx, existing_id: dup.id }
      });
      return jsonResponse({ ok: false, code: 'DUPLICATE_TX_ID', error: 'This Telebirr TX ID has already been submitted.' }, 409);
    }

    const { data: pricingRow } = await supabaseAdmin
      .from('subscription_pricing')
      .select('*')
      .eq('plan_tier', selectedPlan)
      .maybeSingle();

    const submission = {
      id: `pay_${Date.now()}_${randomHex(4)}`,
      phone,
      device_id: deviceId,
      shop_name: shopName,
      selected_plan: selectedPlan,
      amount_etb: Number(amountEtb) || pricingRow?.price_etb || 500,
      telebirr_tx_id: cleanTx,
      payer_phone: payerPhone,
      status: 'pending',
      created_at: new Date().toISOString()
    };

    await supabaseAdmin.from('payment_submissions').insert(submission);
    await auditSecurityEvent(supabaseAdmin, {
      event_type: 'PAYMENT_SUBMITTED',
      severity: 'info',
      tenant_phone: phone,
      device_id: deviceId,
      ip_address: ip,
      details: { selected_plan: selectedPlan, amount_etb: submission.amount_etb, telebirr_tx_id: cleanTx }
    });

    return jsonResponse({ ok: true, submission });
  } catch (err) {
    return jsonResponse({ ok: false, error: (err as Error).message }, 500);
  }
});
