/**
 * Vercel Serverless Helper for BoutiquePOS Licensing & Security Endpoints
 * Uses SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY + LICENSE_SIGNING_PRIVATE_KEY from server env.
 */

import { createClient } from '@supabase/supabase-js';
import { createSupabaseSecurityStore } from './serverSecurity.js';

export function getClientIp(req) {
  const fwd = req.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.headers?.['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
}

export function readServerConfig() {
  const supabaseUrl =
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    'https://ljqtrzbqweuttlmczufv.supabase.co';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const privateKeyJwk = process.env.LICENSE_SIGNING_PRIVATE_KEY || '';
  const adminPasscode = process.env.ADMIN_MASTER_PASSCODE || 'Admin@2026';

  return {
    supabaseUrl,
    serviceRoleKey,
    privateKeyJwk,
    adminPasscode
  };
}

export function createServerStore() {
  const { supabaseUrl, serviceRoleKey } = readServerConfig();
  if (!serviceRoleKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY environment variable is not configured on the server.');
  }
  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  return {
    supabaseAdmin,
    store: createSupabaseSecurityStore(supabaseAdmin)
  };
}

export function applySecurityHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Admin-Passcode');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

export function sendApiResult(res, result) {
  applySecurityHeaders(res);
  if (result.ok) {
    return res.status(result.status || 200).json({ ok: true, ...result.data });
  }
  return res.status(result.status || 400).json({
    ok: false,
    code: result.code || 'ERROR',
    error: result.message || 'Request failed'
  });
}

export function handleCorsAndMethod(req, res, allowedMethods = ['POST']) {
  applySecurityHeaders(res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return false;
  }
  if (!allowedMethods.includes(req.method)) {
    res.status(405).json({ ok: false, code: 'METHOD_NOT_ALLOWED', error: `Method ${req.method} not allowed` });
    return false;
  }
  return true;
}

export function parseJsonBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}
