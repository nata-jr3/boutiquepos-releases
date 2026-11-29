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
-- 🛍️ BOUTIQUE POS & MULTI-TENANT SAAS - ADMINISTRATIVE SCHEMA
-- Project URL: https://ljqtrzbqweuttlmczufv.supabase.co
-- Paste into SQL Editor and click "Run" (Ctrl+Enter / Cmd+Enter)
-- ============================================================

-- 1. Administrative Tenants Registry (Licenses, Trials & Status)
CREATE TABLE IF NOT EXISTS public.tenants (
  phone TEXT PRIMARY KEY,
  id TEXT UNIQUE NOT NULL,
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
  backup_frequency TEXT NOT NULL DEFAULT 'standard' CHECK (backup_frequency IN ('standard', 'multi_device', 'automated_daily', 'realtime_instant')),
  vip_support_channel TEXT NOT NULL DEFAULT 'standard_telegram',
  custom_receipt_config JSONB DEFAULT '{"logo_url": null, "custom_header": null, "custom_footer": null, "social_links": null}'::JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Schema Migrations & Alterations for Existing Deployments
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN DEFAULT FALSE;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS block_reason TEXT DEFAULT 'Account temporarily suspended';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS plan_tier TEXT DEFAULT 'trial';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS max_devices INTEGER DEFAULT 1;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS max_cashier_accounts INTEGER DEFAULT 0;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS has_custom_receipt_branding BOOLEAN DEFAULT FALSE;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS backup_frequency TEXT DEFAULT 'standard';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS vip_support_channel TEXT DEFAULT 'standard_telegram';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS custom_receipt_config JSONB DEFAULT '{"logo_url": null, "custom_header": null, "custom_footer": null, "social_links": null}'::JSONB;

-- 2. Fast Administrative Key-Value Metadata Store
CREATE TABLE IF NOT EXISTS public.tenant_sync_store (
  key TEXT PRIMARY KEY,
  tenant_phone TEXT,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sync_store_tenant ON public.tenant_sync_store(tenant_phone);

-- 3. Device Trial Registry (Anti-Abuse 1-Trial Per Physical Device)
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

CREATE INDEX IF NOT EXISTS idx_device_trial_phone ON public.device_trial_registry(tenant_phone);
CREATE INDEX IF NOT EXISTS idx_device_trial_telegram ON public.device_trial_registry(telegram_user_id);
ALTER TABLE public.device_trial_registry ADD COLUMN IF NOT EXISTS telegram_user_id TEXT;
ALTER TABLE public.device_trial_registry ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'trial_active';

-- 4. Immutable Security & Anti-Fraud Audit Trail Table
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

CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant ON public.audit_logs(tenant_phone);
CREATE INDEX IF NOT EXISTS idx_audit_logs_event ON public.audit_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON public.audit_logs(timestamp);

-- 5. Telebirr Payment Submissions & Verification Queue Table
CREATE TABLE IF NOT EXISTS public.payment_submissions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT,
  shop_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  selected_plan TEXT NOT NULL,
  amount_etb NUMERIC NOT NULL,
  telebirr_tx_id TEXT UNIQUE NOT NULL,
  receipt_image TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  rejection_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_submissions_phone ON public.payment_submissions(phone);
CREATE INDEX IF NOT EXISTS idx_payment_submissions_status ON public.payment_submissions(status);
CREATE INDEX IF NOT EXISTS idx_payment_submissions_tx ON public.payment_submissions(telebirr_tx_id);

-- 6. Global System Announcement Broadcasts Table
CREATE TABLE IF NOT EXISTS public.system_announcements (
  id TEXT PRIMARY KEY,
  message_am TEXT NOT NULL,
  message_en TEXT NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_system_announcements_active ON public.system_announcements(is_active);

-- 7. Enable Row Level Security (RLS) & Policies
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public tenants access" ON public.tenants;
CREATE POLICY "Allow public tenants access" ON public.tenants FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.tenant_sync_store ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public sync store access" ON public.tenant_sync_store;
CREATE POLICY "Allow public sync store access" ON public.tenant_sync_store FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.device_trial_registry ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public device trial access" ON public.device_trial_registry;
CREATE POLICY "Allow public device trial access" ON public.device_trial_registry FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public audit logs access" ON public.audit_logs;
CREATE POLICY "Allow public audit logs access" ON public.audit_logs FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.payment_submissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public payment submissions access" ON public.payment_submissions;
CREATE POLICY "Allow public payment submissions access" ON public.payment_submissions FOR ALL USING (true) WITH CHECK (true);

ALTER TABLE public.system_announcements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public system announcements access" ON public.system_announcements;
CREATE POLICY "Allow public system announcements access" ON public.system_announcements FOR ALL USING (true) WITH CHECK (true);

-- 8. Enable Supabase Realtime Broadcast on Tenants, Sync Store, Payments & Announcements
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'tenants'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tenants;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'tenant_sync_store'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tenant_sync_store;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'device_trial_registry'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.device_trial_registry;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'audit_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.audit_logs;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'payment_submissions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_submissions;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'system_announcements'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.system_announcements;
  END IF;
END $$;
`;
