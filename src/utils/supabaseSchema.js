/**
 * Production Administrative Supabase SQL Schema for Boutique POS & Retail SaaS
 * Project: https://ljqtrzbqweuttlmczufv.supabase.co
 * SQL Editor: https://supabase.com/dashboard/project/ljqtrzbqweuttlmczufv/sql/new
 *
 * NOTE: Strictly manages tenant licensing, device trials, and Telebirr payments.
 * All boutique inventory, sales, receipts, and customer debts remain local on device.
 */

export const SUPABASE_SQL_EDITOR_URL = 'https://supabase.com/dashboard/project/ljqtrzbqweuttlmczufv/sql/new';

export const SUPABASE_SQL_SCHEMA = `-- ============================================================
-- 🛍️ BOUTIQUE POS & MULTI-TENANT SAAS - HARDENED PART 1 + PART 2 SCHEMA
-- Project URL: https://ljqtrzbqweuttlmczufv.supabase.co
-- Paste into SQL Editor and click "Run" (Ctrl+Enter / Cmd+Enter)
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_super_admin')::BOOLEAN, FALSE)
    OR COALESCE((auth.jwt() ->> 'is_super_admin')::BOOLEAN, FALSE)
  );
$$;

-- 1. Administrative Tenants Registry (Licenses, Trials & Status)
CREATE TABLE IF NOT EXISTS public.tenants (
  phone TEXT PRIMARY KEY,
  id TEXT UNIQUE NOT NULL,
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  shop_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  pin TEXT DEFAULT '1234',
  status TEXT DEFAULT 'trial' CHECK (status IN ('trial', 'active_paid', 'pending_verification', 'rejected_payment', 'expired_locked', 'suspended')),
  device_fingerprint TEXT,
  trial_ends_at TIMESTAMPTZ,
  subscription_ends_at TIMESTAMPTZ,
  telebirr_tx_id TEXT,
  transaction_receipt_url TEXT,
  rejection_reason TEXT,
  is_demo_data_wiped BOOLEAN DEFAULT FALSE,
  is_blocked BOOLEAN DEFAULT FALSE,
  block_reason TEXT DEFAULT 'Account temporarily suspended',
  pending_payment JSONB,
  payment_history JSONB DEFAULT '[]'::JSONB,
  plan_tier TEXT NOT NULL DEFAULT 'trial' CHECK (plan_tier IN ('trial', '1_month_promo', '1_month', '3_months', '6_months', '1_year', '2_years')),
  max_devices INTEGER NOT NULL DEFAULT 1,
  max_cashier_accounts INTEGER NOT NULL DEFAULT 0,
  has_custom_receipt_branding BOOLEAN NOT NULL DEFAULT FALSE,
  has_used_first_month_discount BOOLEAN NOT NULL DEFAULT FALSE,
  backup_frequency TEXT NOT NULL DEFAULT 'standard' CHECK (backup_frequency IN ('standard', 'multi_device', 'automated_daily', 'realtime_instant')),
  vip_support_channel TEXT NOT NULL DEFAULT 'standard_telegram',
  custom_receipt_config JSONB DEFAULT '{"logo_url": null, "custom_header": null, "custom_footer": null, "social_links": null}'::JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Registered Devices & Signed Licenses
CREATE TABLE IF NOT EXISTS public.devices (
  device_id TEXT PRIMARY KEY,
  tenant_phone TEXT NOT NULL REFERENCES public.tenants(phone) ON DELETE CASCADE,
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  shop_name TEXT NOT NULL,
  device_name TEXT DEFAULT 'Boutique Terminal',
  platform TEXT DEFAULT 'web',
  public_key TEXT,
  status TEXT NOT NULL DEFAULT 'trial' CHECK (status IN ('active', 'trial', 'expired', 'deactivated', 'transferred')),
  plan_tier TEXT NOT NULL DEFAULT 'trial',
  last_seen_at TIMESTAMPTZ DEFAULT NOW(),
  last_verified_at TIMESTAMPTZ DEFAULT NOW(),
  latest_tx_timestamp BIGINT DEFAULT 0,
  clock_skew_detected BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.licenses (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL REFERENCES public.devices(device_id) ON DELETE CASCADE,
  tenant_phone TEXT NOT NULL REFERENCES public.tenants(phone) ON DELETE CASCADE,
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  plan_tier TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'trial' CHECK (status IN ('trial', 'active', 'expired', 'revoked', 'transferred')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  last_verified_at TIMESTAMPTZ DEFAULT NOW(),
  signing_key_id TEXT NOT NULL DEFAULT 'ecdsa-p256-v1',
  payload JSONB NOT NULL,
  signature TEXT NOT NULL,
  issued_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.device_transfers (
  id TEXT PRIMARY KEY,
  tenant_phone TEXT NOT NULL REFERENCES public.tenants(phone) ON DELETE CASCADE,
  shop_name TEXT,
  from_device_id TEXT NOT NULL,
  to_device_id TEXT NOT NULL,
  initiated_by TEXT NOT NULL CHECK (initiated_by IN ('owner', 'super_admin')),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscription_pricing (
  plan_tier TEXT PRIMARY KEY CHECK (plan_tier IN ('1_month', '3_months', '6_months', '1_year', '2_years')),
  label TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  duration_months INTEGER NOT NULL,
  price_etb NUMERIC NOT NULL CHECK (price_etb > 0),
  effective_monthly_etb NUMERIC NOT NULL,
  effective_monthly_label TEXT NOT NULL,
  badge TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.subscription_pricing
  (plan_tier, label, duration_days, duration_months, price_etb, effective_monthly_etb, effective_monthly_label, badge, is_active)
VALUES
  ('1_month',  '1 Month',  30,  1,  500,  500, '500 ETB/mo',  'Starter Monthly', TRUE),
  ('3_months', '3 Months', 90,  3,  1200, 400, '400 ETB/mo',  'Save 300 ETB',    TRUE),
  ('6_months', '6 Months', 180, 6,  2100, 350, '350 ETB/mo',  'RECOMMENDED',     TRUE),
  ('1_year',   '1 Year',   365, 12, 3600, 300, '300 ETB/mo',  'BEST VALUE',      TRUE),
  ('2_years',  '2 Years',  730, 24, 6000, 250, '250 ETB/mo',  'ULTIMATE VIP',    TRUE)
ON CONFLICT (plan_tier) DO NOTHING;

-- 3. Single-Use Nonces, Rate Limits & Append-Only Security Audit Logs
CREATE TABLE IF NOT EXISTS public.auth_nonces (
  nonce TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  device_id TEXT,
  ip_hash TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  tenant_phone TEXT,
  device_id TEXT,
  actor_user_id UUID,
  ip_address TEXT,
  details JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.prevent_audit_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'security_audit_logs is append-only and immutable';
END;
$$;

DROP TRIGGER IF EXISTS trg_security_audit_no_update ON public.security_audit_logs;
CREATE TRIGGER trg_security_audit_no_update
  BEFORE UPDATE OR DELETE ON public.security_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_mutation();

-- 4. Telebirr Payment Submissions Queue (Unique telebirr_tx_id prevents reuse)
CREATE TABLE IF NOT EXISTS public.payment_submissions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT,
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  device_id TEXT,
  shop_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  selected_plan TEXT NOT NULL,
  amount_etb NUMERIC NOT NULL,
  telebirr_tx_id TEXT UNIQUE NOT NULL,
  receipt_image TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  rejection_reason TEXT,
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Strict RLS Enforcement across all tables (See supabase/migrations/20261203_all_create_and_superadmin.sql)
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_nonces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- 6. Create & Promote Super Admin Auth Account (admin@boutiquepos.pro.et / Admin@2026!)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$
DECLARE
  v_admin_email CONSTANT TEXT := 'admin@boutiquepos.pro.et';
  v_admin_pass  CONSTANT TEXT := 'Admin@2026!';
  v_uid UUID;
BEGIN
  SELECT id INTO v_uid FROM auth.users WHERE email = v_admin_email LIMIT 1;
  IF v_uid IS NULL THEN
    v_uid := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
      v_admin_email, crypt(v_admin_pass, gen_salt('bf')), NOW(),
      '{"provider":"email","providers":["email"],"is_super_admin":true}'::jsonb,
      '{"is_super_admin":true}'::jsonb, NOW(), NOW(), '', '', '', ''
    );
  ELSE
    UPDATE auth.users
    SET encrypted_password = crypt(v_admin_pass, gen_salt('bf')),
        email_confirmed_at = COALESCE(email_confirmed_at, NOW()),
        raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"provider":"email","providers":["email"],"is_super_admin":true}'::jsonb,
        raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || '{"is_super_admin":true}'::jsonb
    WHERE id = v_uid;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.identities WHERE user_id = v_uid AND provider = 'email') THEN
    INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    VALUES (gen_random_uuid(), v_uid, jsonb_build_object('sub', v_uid::text, 'email', v_admin_email, 'email_verified', true, 'phone_verified', false), 'email', v_uid::text, NOW(), NOW(), NOW());
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';
`;
