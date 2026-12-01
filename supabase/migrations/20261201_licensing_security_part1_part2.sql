-- ============================================================
-- BOUTIQUEPOS CLOUD — PART 1 & PART 2 SECURITY HARDENED SCHEMA
-- Tables: tenants, devices, licenses, device_transfers,
--         subscription_pricing, payment_submissions,
--         auth_nonces, rate_limits, security_audit_logs,
--         system_announcements, tenant_sync_store
-- ============================================================

-- 0. Super Admin JWT Claim Helper
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT (
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_super_admin')::BOOLEAN, FALSE)
    OR COALESCE((auth.jwt() ->> 'is_super_admin')::BOOLEAN, FALSE)
  );
$$;

-- 1. Tenants (Businesses Directory)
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

ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS has_used_first_month_discount BOOLEAN DEFAULT FALSE;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN DEFAULT FALSE;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS block_reason TEXT DEFAULT 'Account temporarily suspended';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS plan_tier TEXT DEFAULT 'trial';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS max_devices INTEGER DEFAULT 1;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS max_cashier_accounts INTEGER DEFAULT 0;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS has_custom_receipt_branding BOOLEAN DEFAULT FALSE;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS backup_frequency TEXT DEFAULT 'standard';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS vip_support_channel TEXT DEFAULT 'standard_telegram';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS custom_receipt_config JSONB DEFAULT '{"logo_url": null, "custom_header": null, "custom_footer": null, "social_links": null}'::JSONB;

-- 2. Registered Physical Devices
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

CREATE INDEX IF NOT EXISTS idx_devices_tenant ON public.devices(tenant_phone);
CREATE INDEX IF NOT EXISTS idx_devices_status ON public.devices(status);
CREATE INDEX IF NOT EXISTS idx_devices_owner_uid ON public.devices(owner_user_id);

-- 3. Cryptographically Signed Device Licenses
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

CREATE INDEX IF NOT EXISTS idx_licenses_device ON public.licenses(device_id);
CREATE INDEX IF NOT EXISTS idx_licenses_tenant ON public.licenses(tenant_phone);
CREATE INDEX IF NOT EXISTS idx_licenses_status ON public.licenses(status);

-- 4. Device License Transfers Audit Trail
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

CREATE INDEX IF NOT EXISTS idx_device_transfers_tenant ON public.device_transfers(tenant_phone);
CREATE INDEX IF NOT EXISTS idx_device_transfers_created ON public.device_transfers(created_at DESC);

-- 5. Dynamic Subscription Pricing Table (Editable by Super Admin without redeploying)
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

-- 6. Telebirr Payment Submissions Queue (Unique telebirr_tx_id prevents reuse)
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

ALTER TABLE public.payment_submissions ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.payment_submissions ADD COLUMN IF NOT EXISTS device_id TEXT;
ALTER TABLE public.payment_submissions ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.payment_submissions ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_payment_submissions_phone ON public.payment_submissions(phone);
CREATE INDEX IF NOT EXISTS idx_payment_submissions_status ON public.payment_submissions(status);
CREATE INDEX IF NOT EXISTS idx_payment_submissions_tx ON public.payment_submissions(telebirr_tx_id);

-- 7. Single-Use Replay Protection Nonces (Server / Service Role Only)
CREATE TABLE IF NOT EXISTS public.auth_nonces (
  nonce TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  device_id TEXT,
  ip_hash TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_nonces_expires ON public.auth_nonces(expires_at);

-- 8. Rate Limiting Buckets (Server / Service Role Only)
CREATE TABLE IF NOT EXISTS public.rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Immutable Append-Only Security Audit Logs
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

CREATE INDEX IF NOT EXISTS idx_sec_audit_event ON public.security_audit_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_sec_audit_created ON public.security_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sec_audit_device ON public.security_audit_logs(device_id);

CREATE OR REPLACE FUNCTION public.prevent_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'security_audit_logs is append-only and immutable';
END;
$$;

DROP TRIGGER IF EXISTS trg_security_audit_no_update ON public.security_audit_logs;
CREATE TRIGGER trg_security_audit_no_update
  BEFORE UPDATE OR DELETE ON public.security_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_mutation();

-- Legacy compatibility tables
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  tenant_phone TEXT NOT NULL,
  event_type TEXT NOT NULL,
  details JSONB,
  items JSONB,
  cashier_id TEXT DEFAULT 'cashier_register_1',
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.device_trial_registry (
  device_fingerprint TEXT PRIMARY KEY,
  tenant_phone TEXT,
  trial_started_at TIMESTAMPTZ DEFAULT NOW(),
  trial_expires_at TIMESTAMPTZ NOT NULL,
  hardware_summary JSONB,
  telegram_user_id TEXT,
  status TEXT DEFAULT 'trial_active',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tenant_sync_store (
  key TEXT PRIMARY KEY,
  tenant_phone TEXT,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.system_announcements (
  id TEXT PRIMARY KEY,
  message_am TEXT NOT NULL,
  message_en TEXT NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 10. STRICT ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================

-- Tenants: Owner sees/updates own row; Super Admin full access
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public tenants access" ON public.tenants;
DROP POLICY IF EXISTS "tenants_select_own_or_admin" ON public.tenants;
DROP POLICY IF EXISTS "tenants_insert_own_or_admin" ON public.tenants;
DROP POLICY IF EXISTS "tenants_update_own_or_admin" ON public.tenants;
DROP POLICY IF EXISTS "tenants_delete_admin_only" ON public.tenants;

CREATE POLICY "tenants_select_own_or_admin" ON public.tenants
  FOR SELECT USING (public.is_super_admin() OR owner_user_id = auth.uid());
CREATE POLICY "tenants_insert_own_or_admin" ON public.tenants
  FOR INSERT WITH CHECK (public.is_super_admin() OR owner_user_id = auth.uid());
CREATE POLICY "tenants_update_own_or_admin" ON public.tenants
  FOR UPDATE USING (public.is_super_admin() OR owner_user_id = auth.uid())
  WITH CHECK (public.is_super_admin() OR owner_user_id = auth.uid());
CREATE POLICY "tenants_delete_admin_only" ON public.tenants
  FOR DELETE USING (public.is_super_admin());

-- Devices: Owner reads own devices only; Super Admin full access (writes via Edge Functions / service_role)
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "devices_select_own_or_admin" ON public.devices;
DROP POLICY IF EXISTS "devices_admin_write" ON public.devices;

CREATE POLICY "devices_select_own_or_admin" ON public.devices
  FOR SELECT USING (public.is_super_admin() OR owner_user_id = auth.uid());
CREATE POLICY "devices_admin_write" ON public.devices
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Licenses: Owner reads own licenses; ONLY Super Admin / service_role can issue, extend, or revoke
ALTER TABLE public.licenses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "licenses_select_own_or_admin" ON public.licenses;
DROP POLICY IF EXISTS "licenses_admin_write" ON public.licenses;

CREATE POLICY "licenses_select_own_or_admin" ON public.licenses
  FOR SELECT USING (public.is_super_admin() OR owner_user_id = auth.uid());
CREATE POLICY "licenses_admin_write" ON public.licenses
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Device Transfers: Owner reads own transfers; ONLY Super Admin / service_role writes
ALTER TABLE public.device_transfers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "transfers_select_own_or_admin" ON public.device_transfers;
DROP POLICY IF EXISTS "transfers_admin_write" ON public.device_transfers;

CREATE POLICY "transfers_select_own_or_admin" ON public.device_transfers
  FOR SELECT USING (
    public.is_super_admin() OR EXISTS (
      SELECT 1 FROM public.tenants t WHERE t.phone = device_transfers.tenant_phone AND t.owner_user_id = auth.uid()
    )
  );
CREATE POLICY "transfers_admin_write" ON public.device_transfers
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Subscription Pricing: Readable by all clients; ONLY Super Admin modifies
ALTER TABLE public.subscription_pricing ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pricing_public_read" ON public.subscription_pricing;
DROP POLICY IF EXISTS "pricing_admin_write" ON public.subscription_pricing;

CREATE POLICY "pricing_public_read" ON public.subscription_pricing
  FOR SELECT USING (TRUE);
CREATE POLICY "pricing_admin_write" ON public.subscription_pricing
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Payment Submissions: Owner reads/creates own pending payment; ONLY Super Admin approves/rejects
ALTER TABLE public.payment_submissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public payment submissions access" ON public.payment_submissions;
DROP POLICY IF EXISTS "payments_select_own_or_admin" ON public.payment_submissions;
DROP POLICY IF EXISTS "payments_insert_own" ON public.payment_submissions;
DROP POLICY IF EXISTS "payments_admin_update_delete" ON public.payment_submissions;

CREATE POLICY "payments_select_own_or_admin" ON public.payment_submissions
  FOR SELECT USING (public.is_super_admin() OR owner_user_id = auth.uid());
CREATE POLICY "payments_insert_own" ON public.payment_submissions
  FOR INSERT WITH CHECK ((public.is_super_admin() OR owner_user_id = auth.uid()) AND status = 'pending');
CREATE POLICY "payments_admin_update_delete" ON public.payment_submissions
  FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Security Audit Logs: Read by Super Admin ONLY (append-only via service_role / trigger)
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sec_audit_admin_select" ON public.security_audit_logs;
DROP POLICY IF EXISTS "sec_audit_admin_insert" ON public.security_audit_logs;

CREATE POLICY "sec_audit_admin_select" ON public.security_audit_logs
  FOR SELECT USING (public.is_super_admin());
CREATE POLICY "sec_audit_admin_insert" ON public.security_audit_logs
  FOR INSERT WITH CHECK (public.is_super_admin());

-- Legacy Audit Logs: Read by Super Admin or matching tenant owner; insert allowed for telemetry
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public audit logs access" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_select_own_or_admin" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_insert_authenticated" ON public.audit_logs;

CREATE POLICY "audit_logs_select_own_or_admin" ON public.audit_logs
  FOR SELECT USING (
    public.is_super_admin() OR EXISTS (
      SELECT 1 FROM public.tenants t WHERE t.phone = audit_logs.tenant_phone AND t.owner_user_id = auth.uid()
    )
  );
CREATE POLICY "audit_logs_insert_authenticated" ON public.audit_logs
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL OR public.is_super_admin());

-- Auth Nonces & Rate Limits: Server-Only (Zero client RLS policies)
ALTER TABLE public.auth_nonces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Device Trial Registry: Admin read/write; owner read own
ALTER TABLE public.device_trial_registry ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public device trial access" ON public.device_trial_registry;
CREATE POLICY "trial_registry_read_own_or_admin" ON public.device_trial_registry
  FOR SELECT USING (
    public.is_super_admin() OR EXISTS (
      SELECT 1 FROM public.tenants t WHERE t.phone = device_trial_registry.tenant_phone AND t.owner_user_id = auth.uid()
    )
  );
CREATE POLICY "trial_registry_admin_write" ON public.device_trial_registry
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- System Announcements: Public read; Admin write
ALTER TABLE public.system_announcements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public system announcements access" ON public.system_announcements;
CREATE POLICY "announcements_public_read" ON public.system_announcements FOR SELECT USING (TRUE);
CREATE POLICY "announcements_admin_write" ON public.system_announcements
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Tenant Sync Store: Owner / Admin scoped
ALTER TABLE public.tenant_sync_store ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public sync store access" ON public.tenant_sync_store;
CREATE POLICY "sync_store_own_or_admin" ON public.tenant_sync_store
  FOR ALL USING (
    public.is_super_admin() OR EXISTS (
      SELECT 1 FROM public.tenants t WHERE t.phone = tenant_sync_store.tenant_phone AND t.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.is_super_admin() OR EXISTS (
      SELECT 1 FROM public.tenants t WHERE t.phone = tenant_sync_store.tenant_phone AND t.owner_user_id = auth.uid()
    )
  );

-- ============================================================
-- SUPER ADMIN USER PROMOTION SNIPPET (Run in SQL Editor once)
-- ============================================================
-- UPDATE auth.users
-- SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"is_super_admin": true}'::jsonb
-- WHERE email = 'your-super-admin-email@example.com';
