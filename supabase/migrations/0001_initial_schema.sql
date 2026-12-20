-- ============================================================================
-- CampusDrive: Multi-Tenant SaaS Cloud File Vault
-- Migration 0001: Core Schema, Indexes, Helper Functions & Row Level Security
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  slug TEXT NOT NULL UNIQUE,
  organization_type TEXT NOT NULL DEFAULT 'University',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  storage_limit BIGINT NOT NULL DEFAULT 524288000 CHECK (storage_limit > 0), -- 500 MB default
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  is_platform_admin BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'tenant_member' CHECK (role IN ('tenant_admin', 'tenant_member')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1 AND char_length(name) <= 120),
  parent_folder_id UUID REFERENCES public.folders(id) ON DELETE CASCADE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_folders_unique_root
  ON public.folders (tenant_id, lower(name))
  WHERE parent_folder_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_folders_unique_nested
  ON public.folders (tenant_id, parent_folder_id, lower(name))
  WHERE parent_folder_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  folder_id UUID REFERENCES public.folders(id) ON DELETE SET NULL,
  original_name TEXT NOT NULL CHECK (char_length(trim(original_name)) >= 1),
  storage_path TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  file_type TEXT NOT NULL DEFAULT 'other',
  file_size BIGINT NOT NULL CHECK (file_size >= 0),
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'tenant_member' CHECK (role IN ('tenant_admin', 'tenant_member')),
  token_hash TEXT NOT NULL UNIQUE,
  invited_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. INDEXES FOR TENANT-SCOPED QUERIES
-- ----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_memberships_user_id ON public.memberships (user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_tenant_id ON public.memberships (tenant_id);
CREATE INDEX IF NOT EXISTS idx_folders_tenant_parent ON public.folders (tenant_id, parent_folder_id);
CREATE INDEX IF NOT EXISTS idx_files_tenant_folder ON public.files (tenant_id, folder_id);
CREATE INDEX IF NOT EXISTS idx_files_tenant_created ON public.files (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_tenant_created ON public.activity_logs (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invitations_tenant_email ON public.invitations (tenant_id, lower(email));

-- ----------------------------------------------------------------------------
-- 3. HELPER FUNCTIONS (SECURITY DEFINER to avoid RLS recursion)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND is_platform_admin = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_member(target_tenant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.memberships m
    JOIN public.tenants t ON t.id = m.tenant_id
    WHERE m.tenant_id = target_tenant_id
      AND m.user_id = auth.uid()
      AND m.status = 'active'
      AND t.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_admin(target_tenant_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.memberships m
    JOIN public.tenants t ON t.id = m.tenant_id
    WHERE m.tenant_id = target_tenant_id
      AND m.user_id = auth.uid()
      AND m.role = 'tenant_admin'
      AND m.status = 'active'
      AND t.status = 'active'
  );
$$;

-- Trigger to keep files.updated_at fresh
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_files_updated_at ON public.files;
CREATE TRIGGER trg_files_updated_at
  BEFORE UPDATE ON public.files
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------

ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

-- TENANTS
CREATE POLICY "tenants_select_member_or_platform_admin"
  ON public.tenants FOR SELECT
  USING (public.is_tenant_member(id) OR public.is_platform_admin());

CREATE POLICY "tenants_update_admin_or_platform_admin"
  ON public.tenants FOR UPDATE
  USING (public.is_tenant_admin(id) OR public.is_platform_admin())
  WITH CHECK (public.is_tenant_admin(id) OR public.is_platform_admin());

-- PROFILES
CREATE POLICY "profiles_select_self_or_cotenant_or_platform_admin"
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR public.is_platform_admin()
    OR EXISTS (
      SELECT 1 FROM public.memberships m1
      JOIN public.memberships m2 ON m1.tenant_id = m2.tenant_id
      WHERE m1.user_id = auth.uid()
        AND m2.user_id = profiles.id
        AND m1.status = 'active'
    )
  );

CREATE POLICY "profiles_update_self"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND is_platform_admin = (SELECT is_platform_admin FROM public.profiles WHERE id = auth.uid()));

-- MEMBERSHIPS
CREATE POLICY "memberships_select_same_tenant"
  ON public.memberships FOR SELECT
  USING (public.is_tenant_member(tenant_id) OR user_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY "memberships_update_tenant_admin"
  ON public.memberships FOR UPDATE
  USING (public.is_tenant_admin(tenant_id))
  WITH CHECK (public.is_tenant_admin(tenant_id));

CREATE POLICY "memberships_delete_tenant_admin"
  ON public.memberships FOR DELETE
  USING (public.is_tenant_admin(tenant_id) AND user_id <> auth.uid());

-- FOLDERS
CREATE POLICY "folders_select_tenant_member"
  ON public.folders FOR SELECT
  USING (public.is_tenant_member(tenant_id));

CREATE POLICY "folders_insert_tenant_member"
  ON public.folders FOR INSERT
  WITH CHECK (public.is_tenant_member(tenant_id));

CREATE POLICY "folders_update_tenant_member"
  ON public.folders FOR UPDATE
  USING (public.is_tenant_member(tenant_id))
  WITH CHECK (public.is_tenant_member(tenant_id));

CREATE POLICY "folders_delete_tenant_admin_or_creator"
  ON public.folders FOR DELETE
  USING (public.is_tenant_admin(tenant_id) OR (public.is_tenant_member(tenant_id) AND created_by = auth.uid()));

-- FILES
CREATE POLICY "files_select_tenant_member"
  ON public.files FOR SELECT
  USING (public.is_tenant_member(tenant_id));

CREATE POLICY "files_insert_tenant_member"
  ON public.files FOR INSERT
  WITH CHECK (public.is_tenant_member(tenant_id));

CREATE POLICY "files_update_tenant_admin_or_uploader"
  ON public.files FOR UPDATE
  USING (public.is_tenant_admin(tenant_id) OR (public.is_tenant_member(tenant_id) AND uploaded_by = auth.uid()))
  WITH CHECK (public.is_tenant_member(tenant_id));

CREATE POLICY "files_delete_tenant_admin_or_uploader"
  ON public.files FOR DELETE
  USING (public.is_tenant_admin(tenant_id) OR (public.is_tenant_member(tenant_id) AND uploaded_by = auth.uid()));

-- ACTIVITY LOGS
CREATE POLICY "activity_logs_select_tenant_member"
  ON public.activity_logs FOR SELECT
  USING (public.is_tenant_member(tenant_id) OR public.is_platform_admin());

CREATE POLICY "activity_logs_insert_tenant_member"
  ON public.activity_logs FOR INSERT
  WITH CHECK (public.is_tenant_member(tenant_id));

-- INVITATIONS
CREATE POLICY "invitations_select_tenant_admin"
  ON public.invitations FOR SELECT
  USING (public.is_tenant_admin(tenant_id));

CREATE POLICY "invitations_insert_tenant_admin"
  ON public.invitations FOR INSERT
  WITH CHECK (public.is_tenant_admin(tenant_id));

CREATE POLICY "invitations_delete_tenant_admin"
  ON public.invitations FOR DELETE
  USING (public.is_tenant_admin(tenant_id));

-- ----------------------------------------------------------------------------
-- 5. SCHEMA & TABLE GRANTS
-- ----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

