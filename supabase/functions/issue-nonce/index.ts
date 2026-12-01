import {
  CORS_HEADERS,
  NONCE_TTL_MS,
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
    const action = String(body.action || 'activation');
    const deviceId = body.device_id ? String(body.device_id) : null;

    const rl = await checkRateLimit(supabaseAdmin, 'issue-nonce', ip, deviceId, 40, 25);
    if (!rl.ok) return jsonResponse({ ok: false, code: rl.code, error: rl.error }, rl.status);

    const nonce = `nce_${randomHex(16)}`;
    const expiresAt = new Date(Date.now() + NONCE_TTL_MS).toISOString();
    await supabaseAdmin.from('auth_nonces').insert({
      nonce,
      action,
      device_id: deviceId,
      ip_hash: ip,
      expires_at: expiresAt
    });

    return jsonResponse({
      ok: true,
      nonce,
      action,
      expires_in: 60,
      expires_at: expiresAt,
      server_time: new Date().toISOString()
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: (err as Error).message }, 500);
  }
});
