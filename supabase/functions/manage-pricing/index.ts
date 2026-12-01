import {
  CORS_HEADERS,
  auditSecurityEvent,
  getIpFromRequest,
  getSupabaseAdmin,
  jsonResponse,
  verifySuperAdmin
} from '../_shared/security.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  try {
    const ip = getIpFromRequest(req);
    const supabaseAdmin = getSupabaseAdmin();

    if (req.method === 'GET') {
      const { data: pricing } = await supabaseAdmin
        .from('subscription_pricing')
        .select('*')
        .order('duration_days', { ascending: true });
      return jsonResponse({ ok: true, pricing: pricing || [] });
    }

    const admin = await verifySuperAdmin(req, supabaseAdmin, ip);
    if (!admin.ok) return jsonResponse({ ok: false, code: admin.code, error: admin.error }, admin.status);

    const body = await req.json().catch(() => ({}));
    const updates = Array.isArray(body.pricing) ? body.pricing : [body];
    const nowIso = new Date().toISOString();

    for (const row of updates) {
      if (!row?.plan_tier) continue;
      const price = Number(row.price_etb);
      if (!Number.isFinite(price) || price <= 0) {
        return jsonResponse({ ok: false, code: 'INVALID_PRICE', error: `Invalid price for ${row.plan_tier}` }, 400);
      }
      const months = Math.max(1, Number(row.duration_months) || 1);
      const effMonthly = Number(row.effective_monthly_etb) || Math.round(price / months);
      await supabaseAdmin.from('subscription_pricing').upsert({
        plan_tier: row.plan_tier,
        label: row.label || row.plan_tier,
        duration_days: Number(row.duration_days) || months * 30,
        duration_months: months,
        price_etb: price,
        effective_monthly_etb: effMonthly,
        effective_monthly_label: row.effective_monthly_label || `${effMonthly} ETB/mo`,
        badge: row.badge || '',
        is_active: row.is_active !== false,
        updated_by: admin.user.id,
        updated_at: nowIso
      });
    }

    await auditSecurityEvent(supabaseAdmin, {
      event_type: 'PRICING_UPDATED',
      severity: 'info',
      actor_user_id: admin.user.id,
      ip_address: ip,
      details: { updated_count: updates.length }
    });

    const { data: pricing } = await supabaseAdmin
      .from('subscription_pricing')
      .select('*')
      .order('duration_days', { ascending: true });
    return jsonResponse({ ok: true, pricing: pricing || [] });
  } catch (err) {
    return jsonResponse({ ok: false, error: (err as Error).message }, 500);
  }
});
