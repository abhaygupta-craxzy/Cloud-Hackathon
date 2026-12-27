-- ============================================================================
-- CampusDrive: Multi-Tenant SaaS Cloud File Vault
-- Migration 0003: Compliance (15 MB Quota, Owner/Member Roles, Versioning,
--                 Expiring Share Links, Tenant-Scoped Deduplication & RPCs)
-- ============================================================================
-- IMPORTANT: Review before running. Designed to preserve all existing data.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. TENANT QUOTA ALIGNMENT (500 MB -> 15 MB)
-- ----------------------------------------------------------------------------

ALTER TABLE public.tenants
  ALTER COLUMN storage_limit SET DEFAULT 15728640; -- 15 MB (15 * 1024 * 1024)

-- Update existing tenants from old 500 MB default to 15 MB.
-- Note: Existing files are NEVER deleted even if current usage > 15 MB;
-- over-quota tenants simply cannot upload new files until space is freed.
UPDATE public.tenants
SET storage_limit = 15728640
WHERE storage_limit = 524288000 OR storage_limit > 15728640;

-- ----------------------------------------------------------------------------
-- 2. ROLE MIGRATION (tenant_admin/tenant_member -> owner/member)
-- ----------------------------------------------------------------------------

-- Drop existing role CHECK constraints safely regardless of auto-generated names
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.memberships'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.memberships DROP CONSTRAINT %I', r.conname);
  END LOOP;

  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.invitations'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.invitations DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

UPDATE public.memberships
SET role = CASE
  WHEN role = 'tenant_admin' THEN 'owner'
  WHEN role = 'tenant_member' THEN 'member'
  ELSE role
END;

UPDATE public.invitations
SET role = CASE
  WHEN role = 'tenant_admin' THEN 'owner'
  WHEN role = 'tenant_member' THEN 'member'
  ELSE role
END;

ALTER TABLE public.memberships
  ALTER COLUMN role SET DEFAULT 'member',
  ADD CONSTRAINT memberships_role_check CHECK (role IN ('owner', 'member'));

ALTER TABLE public.invitations
  ALTER COLUMN role SET DEFAULT 'member',
  ADD CONSTRAINT invitations_role_check CHECK (role IN ('owner', 'member'));

-- Update helper functions: introduce is_tenant_owner and keep is_tenant_admin
-- as a backwards-compatible alias so all existing RLS policies remain valid.
CREATE OR REPLACE FUNCTION public.is_tenant_owner(target_tenant_id UUID)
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
      AND m.role = 'owner'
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
  SELECT public.is_tenant_owner(target_tenant_id);
$$;

-- ----------------------------------------------------------------------------
-- 3. USER THEME PREFERENCE (for Dual-Theme Architecture)
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS theme_preference TEXT NOT NULL DEFAULT 'system';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_theme_preference_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_theme_preference_check
      CHECK (theme_preference IN ('system', 'light', 'dark'));
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 4. TENANT-SCOPED DEDUPLICATION BLOBS (tenant_blobs)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tenant_blobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  content_hash TEXT NOT NULL,
  storage_path TEXT NOT NULL UNIQUE,
  byte_size BIGINT NOT NULL CHECK (byte_size >= 0),
  mime_type TEXT NOT NULL,
  ref_count INTEGER NOT NULL DEFAULT 0 CHECK (ref_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, content_hash)
);

CREATE INDEX IF NOT EXISTS idx_tenant_blobs_tenant_hash
  ON public.tenant_blobs (tenant_id, content_hash);

-- ----------------------------------------------------------------------------
-- 5. FILE VERSIONING (file_versions + files extensions)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.file_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id UUID NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  blob_id UUID NOT NULL REFERENCES public.tenant_blobs(id) ON DELETE RESTRICT,
  version_number INTEGER NOT NULL CHECK (version_number >= 1),
  original_name TEXT NOT NULL CHECK (char_length(trim(original_name)) >= 1),
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size >= 0),
  content_hash TEXT NOT NULL,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  restored_from_version_id UUID REFERENCES public.file_versions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (file_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_file_versions_file_ver
  ON public.file_versions (file_id, version_number DESC);

CREATE INDEX IF NOT EXISTS idx_file_versions_tenant
  ON public.file_versions (tenant_id, created_at DESC);

ALTER TABLE public.files
  ADD COLUMN IF NOT EXISTS current_version_id UUID REFERENCES public.file_versions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS version_count INTEGER NOT NULL DEFAULT 1 CHECK (version_count >= 0);

CREATE INDEX IF NOT EXISTS idx_files_tenant_folder_name
  ON public.files (tenant_id, folder_id, lower(original_name));

-- Trigger to keep tenant_blobs.ref_count strictly synchronized with file_versions
CREATE OR REPLACE FUNCTION public.sync_blob_ref_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.tenant_blobs
    SET ref_count = ref_count + 1
    WHERE id = NEW.blob_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.tenant_blobs
    SET ref_count = GREATEST(0, ref_count - 1)
    WHERE id = OLD.blob_id;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' AND OLD.blob_id IS DISTINCT FROM NEW.blob_id THEN
    UPDATE public.tenant_blobs
    SET ref_count = GREATEST(0, ref_count - 1)
    WHERE id = OLD.blob_id;
    UPDATE public.tenant_blobs
    SET ref_count = ref_count + 1
    WHERE id = NEW.blob_id;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_file_versions_ref_count ON public.file_versions;
CREATE TRIGGER trg_file_versions_ref_count
  AFTER INSERT OR DELETE OR UPDATE OF blob_id ON public.file_versions
  FOR EACH ROW EXECUTE FUNCTION public.sync_blob_ref_count();

-- Backfill existing files into tenant_blobs and file_versions (idempotent)
DO $$
DECLARE
  f RECORD;
  v_blob_id UUID;
  v_ver_id UUID;
  v_hash TEXT;
BEGIN
  FOR f IN
    SELECT * FROM public.files
    WHERE current_version_id IS NULL
  LOOP
    v_hash := 'legacy-' || f.id::text;

    INSERT INTO public.tenant_blobs (tenant_id, content_hash, storage_path, byte_size, mime_type, ref_count)
    VALUES (f.tenant_id, v_hash, f.storage_path, f.file_size, f.mime_type, 0)
    ON CONFLICT (tenant_id, content_hash) DO UPDATE
      SET storage_path = EXCLUDED.storage_path
    RETURNING id INTO v_blob_id;

    INSERT INTO public.file_versions (
      file_id, tenant_id, blob_id, version_number, original_name,
      storage_path, mime_type, file_size, content_hash, uploaded_by, created_at
    )
    VALUES (
      f.id, f.tenant_id, v_blob_id, 1, f.original_name,
      f.storage_path, f.mime_type, f.file_size, v_hash, f.uploaded_by, f.created_at
    )
    ON CONFLICT (file_id, version_number) DO NOTHING
    RETURNING id INTO v_ver_id;

    IF v_ver_id IS NOT NULL THEN
      UPDATE public.files
      SET current_version_id = v_ver_id, version_count = 1
      WHERE id = f.id;
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 6. EXPIRING SHARE LINKS (share_links)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.share_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  version_id UUID REFERENCES public.file_versions(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  access_count INTEGER NOT NULL DEFAULT 0,
  last_accessed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_share_links_tenant_file
  ON public.share_links (tenant_id, file_id);

CREATE INDEX IF NOT EXISTS idx_share_links_expires
  ON public.share_links (expires_at);

-- ----------------------------------------------------------------------------
-- 7. CONCURRENCY-SAFE QUOTA & VERSIONING RPC FUNCTIONS
-- ----------------------------------------------------------------------------

-- Returns exact quota usage for a tenant (counting deduplicated blobs once)
CREATE OR REPLACE FUNCTION public.get_tenant_usage(p_tenant_id UUID)
RETURNS TABLE (
  used_bytes BIGINT,
  quota_bytes BIGINT,
  available_bytes BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COALESCE((
      SELECT SUM(b.byte_size)::BIGINT
      FROM public.tenant_blobs b
      WHERE b.tenant_id = t.id AND b.ref_count > 0
    ), 0::BIGINT) AS used_bytes,
    t.storage_limit AS quota_bytes,
    GREATEST(0::BIGINT, t.storage_limit - COALESCE((
      SELECT SUM(b.byte_size)::BIGINT
      FROM public.tenant_blobs b
      WHERE b.tenant_id = t.id AND b.ref_count > 0
    ), 0::BIGINT)) AS available_bytes
  FROM public.tenants t
  WHERE t.id = p_tenant_id;
$$;

-- Atomically checks quota (with FOR UPDATE tenant lock), creates/reuses blob,
-- creates or versions the logical file, evicts versions beyond p_max_versions,
-- and returns orphaned storage paths to be removed from Supabase Storage.
CREATE OR REPLACE FUNCTION public.commit_file_upload(
  p_tenant_id UUID,
  p_folder_id UUID,
  p_user_id UUID,
  p_original_name TEXT,
  p_storage_path TEXT,
  p_mime_type TEXT,
  p_file_type TEXT,
  p_file_size BIGINT,
  p_content_hash TEXT,
  p_max_versions INTEGER DEFAULT 3
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit BIGINT;
  v_used BIGINT;
  v_blob_id UUID;
  v_blob_storage_path TEXT;
  v_deduplicated BOOLEAN := false;
  v_file_id UUID;
  v_next_ver INTEGER;
  v_ver_id UUID;
  v_ver_count INTEGER;
  v_orphans TEXT[] := ARRAY[]::TEXT[];
  v_discard_uploaded BOOLEAN := false;
BEGIN
  -- Serialize concurrent uploads per tenant
  SELECT storage_limit INTO v_limit
  FROM public.tenants
  WHERE id = p_tenant_id AND status = 'active'
  FOR UPDATE;

  IF v_limit IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'status', 403, 'error', 'Workspace not found or suspended');
  END IF;

  SELECT COALESCE(SUM(byte_size), 0)::BIGINT INTO v_used
  FROM public.tenant_blobs
  WHERE tenant_id = p_tenant_id AND ref_count > 0;

  -- Check if identical content already exists for this tenant
  SELECT id, storage_path INTO v_blob_id, v_blob_storage_path
  FROM public.tenant_blobs
  WHERE tenant_id = p_tenant_id AND content_hash = p_content_hash AND ref_count > 0
  LIMIT 1;

  IF v_blob_id IS NOT NULL THEN
    v_deduplicated := true;
    -- If caller uploaded a new temporary object, mark it for cleanup
    IF p_storage_path IS NOT NULL AND p_storage_path <> v_blob_storage_path THEN
      v_discard_uploaded := true;
      v_orphans := array_append(v_orphans, p_storage_path);
    END IF;
  ELSE
    -- New physical content: enforce quota strictly
    IF v_used + p_file_size > v_limit THEN
      RETURN jsonb_build_object(
        'ok', false,
        'status', 403,
        'error', 'Tenant storage quota exceeded',
        'used_bytes', v_used,
        'requested_bytes', p_file_size,
        'available_bytes', GREATEST(0, v_limit - v_used),
        'quota_bytes', v_limit
      );
    END IF;

    -- Remove any dormant row (ref_count <= 0) first so its storage_path is never silently overwritten
    WITH dormant AS (
      DELETE FROM public.tenant_blobs
      WHERE tenant_id = p_tenant_id AND content_hash = p_content_hash AND ref_count <= 0
      RETURNING storage_path
    )
    SELECT COALESCE(array_cat(v_orphans, array_agg(storage_path)), v_orphans)
    INTO v_orphans
    FROM dormant;

    INSERT INTO public.tenant_blobs (tenant_id, content_hash, storage_path, byte_size, mime_type, ref_count)
    VALUES (p_tenant_id, p_content_hash, p_storage_path, p_file_size, p_mime_type, 0)
    RETURNING id, storage_path INTO v_blob_id, v_blob_storage_path;
  END IF;

  -- Find existing logical file in the same folder (case-insensitive)
  IF p_folder_id IS NULL THEN
    SELECT id INTO v_file_id
    FROM public.files
    WHERE tenant_id = p_tenant_id AND folder_id IS NULL AND lower(original_name) = lower(p_original_name)
    ORDER BY created_at ASC
    LIMIT 1
    FOR UPDATE;
  ELSE
    SELECT id INTO v_file_id
    FROM public.files
    WHERE tenant_id = p_tenant_id AND folder_id = p_folder_id AND lower(original_name) = lower(p_original_name)
    ORDER BY created_at ASC
    LIMIT 1
    FOR UPDATE;
  END IF;

  IF v_file_id IS NULL THEN
    INSERT INTO public.files (
      tenant_id, folder_id, original_name, storage_path,
      mime_type, file_type, file_size, uploaded_by, version_count
    )
    VALUES (
      p_tenant_id, p_folder_id, p_original_name, v_blob_storage_path,
      p_mime_type, p_file_type, p_file_size, p_user_id, 1
    )
    RETURNING id INTO v_file_id;
    v_next_ver := 1;
  ELSE
    SELECT COALESCE(MAX(version_number), 0) + 1 INTO v_next_ver
    FROM public.file_versions
    WHERE file_id = v_file_id;
  END IF;

  INSERT INTO public.file_versions (
    file_id, tenant_id, blob_id, version_number, original_name,
    storage_path, mime_type, file_size, content_hash, uploaded_by
  )
  VALUES (
    v_file_id, p_tenant_id, v_blob_id, v_next_ver, p_original_name,
    v_blob_storage_path, p_mime_type, p_file_size, p_content_hash, p_user_id
  )
  RETURNING id INTO v_ver_id;

  -- Evict versions older than the latest p_max_versions (3)
  DELETE FROM public.file_versions
  WHERE id IN (
    SELECT id
    FROM public.file_versions
    WHERE file_id = v_file_id
    ORDER BY version_number DESC
    OFFSET GREATEST(1, p_max_versions)
  );

  SELECT COUNT(*)::INTEGER INTO v_ver_count
  FROM public.file_versions
  WHERE file_id = v_file_id;

  UPDATE public.files
  SET
    original_name = p_original_name,
    storage_path = v_blob_storage_path,
    mime_type = p_mime_type,
    file_type = p_file_type,
    file_size = p_file_size,
    uploaded_by = p_user_id,
    current_version_id = v_ver_id,
    version_count = v_ver_count,
    updated_at = now()
  WHERE id = v_file_id;

  -- Clean up any blobs whose ref_count dropped to 0 and collect storage paths
  WITH removed AS (
    DELETE FROM public.tenant_blobs
    WHERE tenant_id = p_tenant_id AND ref_count <= 0
    RETURNING storage_path
  )
  SELECT COALESCE(array_cat(v_orphans, array_agg(storage_path)), v_orphans)
  INTO v_orphans
  FROM removed;

  RETURN jsonb_build_object(
    'ok', true,
    'file_id', v_file_id,
    'version_id', v_ver_id,
    'version_number', v_next_ver,
    'version_count', v_ver_count,
    'deduplicated', v_deduplicated,
    'discard_uploaded', v_discard_uploaded,
    'orphan_paths', to_jsonb(v_orphans)
  );
END;
$$;

-- Atomically restores an old version by creating a new latest version pointing
-- to the historical blob (zero extra storage used if blob still retained),
-- enforcing the max-versions retention limit and collecting any orphaned paths.
CREATE OR REPLACE FUNCTION public.restore_file_version(
  p_tenant_id UUID,
  p_file_id UUID,
  p_version_id UUID,
  p_user_id UUID,
  p_max_versions INTEGER DEFAULT 3
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_status TEXT;
  v_file_row public.files%ROWTYPE;
  v_source_ver public.file_versions%ROWTYPE;
  v_next_ver INTEGER;
  v_new_ver_id UUID;
  v_ver_count INTEGER;
  v_orphans TEXT[] := ARRAY[]::TEXT[];
BEGIN
  SELECT status INTO v_tenant_status
  FROM public.tenants
  WHERE id = p_tenant_id
  FOR UPDATE;

  IF v_tenant_status IS NULL OR v_tenant_status <> 'active' THEN
    RETURN jsonb_build_object('ok', false, 'status', 403, 'error', 'Workspace not found or suspended');
  END IF;

  SELECT * INTO v_file_row
  FROM public.files
  WHERE id = p_file_id AND tenant_id = p_tenant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'status', 404, 'error', 'File not found');
  END IF;

  SELECT * INTO v_source_ver
  FROM public.file_versions
  WHERE id = p_version_id AND file_id = p_file_id AND tenant_id = p_tenant_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'status', 404, 'error', 'Version not found');
  END IF;

  SELECT COALESCE(MAX(version_number), 0) + 1 INTO v_next_ver
  FROM public.file_versions
  WHERE file_id = p_file_id;

  INSERT INTO public.file_versions (
    file_id, tenant_id, blob_id, version_number, original_name,
    storage_path, mime_type, file_size, content_hash, uploaded_by, restored_from_version_id
  )
  VALUES (
    p_file_id, p_tenant_id, v_source_ver.blob_id, v_next_ver, v_file_row.original_name,
    v_source_ver.storage_path, v_source_ver.mime_type, v_source_ver.file_size,
    v_source_ver.content_hash, p_user_id, v_source_ver.id
  )
  RETURNING id INTO v_new_ver_id;

  DELETE FROM public.file_versions
  WHERE id IN (
    SELECT id
    FROM public.file_versions
    WHERE file_id = p_file_id
    ORDER BY version_number DESC
    OFFSET GREATEST(1, p_max_versions)
  );

  SELECT COUNT(*)::INTEGER INTO v_ver_count
  FROM public.file_versions
  WHERE file_id = p_file_id;

  UPDATE public.files
  SET
    storage_path = v_source_ver.storage_path,
    mime_type = v_source_ver.mime_type,
    file_size = v_source_ver.file_size,
    uploaded_by = p_user_id,
    current_version_id = v_new_ver_id,
    version_count = v_ver_count,
    updated_at = now()
  WHERE id = p_file_id;

  WITH removed AS (
    DELETE FROM public.tenant_blobs
    WHERE tenant_id = p_tenant_id AND ref_count <= 0
    RETURNING storage_path
  )
  SELECT COALESCE(array_agg(storage_path), ARRAY[]::TEXT[])
  INTO v_orphans
  FROM removed;

  RETURN jsonb_build_object(
    'ok', true,
    'file_id', p_file_id,
    'version_id', v_new_ver_id,
    'version_number', v_next_ver,
    'restored_from_version_number', v_source_ver.version_number,
    'version_count', v_ver_count,
    'orphan_paths', to_jsonb(v_orphans)
  );
END;
$$;

-- Atomically deletes a logical file (cascading its versions and decrementing
-- blob ref_counts) and collects storage_paths of blobs with ref_count = 0.
CREATE OR REPLACE FUNCTION public.delete_file_and_collect_orphans(
  p_tenant_id UUID,
  p_file_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_file_row public.files%ROWTYPE;
  v_orphans TEXT[] := ARRAY[]::TEXT[];
BEGIN
  -- Lock tenant row to prevent concurrent upload from reusing a blob being reclaimed
  PERFORM 1 FROM public.tenants WHERE id = p_tenant_id FOR UPDATE;

  DELETE FROM public.files
  WHERE id = p_file_id AND tenant_id = p_tenant_id
  RETURNING * INTO v_file_row;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'status', 404, 'error', 'File not found');
  END IF;

  WITH removed AS (
    DELETE FROM public.tenant_blobs
    WHERE tenant_id = p_tenant_id AND ref_count <= 0
    RETURNING storage_path
  )
  SELECT COALESCE(array_agg(storage_path), ARRAY[]::TEXT[])
  INTO v_orphans
  FROM removed;

  RETURN jsonb_build_object(
    'ok', true,
    'file_id', v_file_row.id,
    'original_name', v_file_row.original_name,
    'file_size', v_file_row.file_size,
    'orphan_paths', to_jsonb(v_orphans)
  );
END;
$$;

-- Restrict privileged SECURITY DEFINER RPCs to service_role only
REVOKE ALL ON FUNCTION public.sync_blob_ref_count() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_tenant_usage(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.commit_file_upload(UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.restore_file_version(UUID, UUID, UUID, UUID, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_file_and_collect_orphans(UUID, UUID) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_tenant_usage(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.commit_file_upload(UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.restore_file_version(UUID, UUID, UUID, UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_file_and_collect_orphans(UUID, UUID) TO service_role;

-- ----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY FOR NEW TABLES
-- ----------------------------------------------------------------------------

ALTER TABLE public.tenant_blobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;

-- TENANT BLOBS (read-only to authenticated members; mutations via service_role RPCs only)
DROP POLICY IF EXISTS "tenant_blobs_select_member" ON public.tenant_blobs;
DROP POLICY IF EXISTS "tenant_blobs_insert_member" ON public.tenant_blobs;
DROP POLICY IF EXISTS "tenant_blobs_delete_owner_or_member" ON public.tenant_blobs;
CREATE POLICY "tenant_blobs_select_member"
  ON public.tenant_blobs FOR SELECT
  USING (public.is_tenant_member(tenant_id));

-- FILE VERSIONS (read-only to authenticated members; mutations via service_role RPCs only)
DROP POLICY IF EXISTS "file_versions_select_member" ON public.file_versions;
DROP POLICY IF EXISTS "file_versions_insert_member" ON public.file_versions;
DROP POLICY IF EXISTS "file_versions_delete_owner_or_uploader" ON public.file_versions;
CREATE POLICY "file_versions_select_member"
  ON public.file_versions FOR SELECT
  USING (public.is_tenant_member(tenant_id));

-- SHARE LINKS
DROP POLICY IF EXISTS "share_links_select_member" ON public.share_links;
CREATE POLICY "share_links_select_member"
  ON public.share_links FOR SELECT
  USING (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "share_links_insert_member" ON public.share_links;
CREATE POLICY "share_links_insert_member"
  ON public.share_links FOR INSERT
  WITH CHECK (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "share_links_update_owner_or_creator" ON public.share_links;
CREATE POLICY "share_links_update_owner_or_creator"
  ON public.share_links FOR UPDATE
  USING (public.is_tenant_owner(tenant_id) OR (public.is_tenant_member(tenant_id) AND created_by = auth.uid()))
  WITH CHECK (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "share_links_delete_owner_or_creator" ON public.share_links;
CREATE POLICY "share_links_delete_owner_or_creator"
  ON public.share_links FOR DELETE
  USING (public.is_tenant_owner(tenant_id) OR (public.is_tenant_member(tenant_id) AND created_by = auth.uid()));

-- ----------------------------------------------------------------------------
-- 9. STORAGE BUCKET HARDENING (15 MB + PDF/PNG/JPG/DOCX ONLY)
-- ----------------------------------------------------------------------------

UPDATE storage.buckets
SET
  public = false,
  file_size_limit = 15728640, -- 15 MB
  allowed_mime_types = ARRAY[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
WHERE id = 'campusdrive-vault';

GRANT SELECT ON public.tenant_blobs TO authenticated;
GRANT SELECT ON public.file_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.share_links TO authenticated;
GRANT ALL ON public.tenant_blobs, public.file_versions, public.share_links TO service_role;

COMMIT;
