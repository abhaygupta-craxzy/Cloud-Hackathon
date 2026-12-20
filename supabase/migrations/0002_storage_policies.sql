-- ============================================================================
-- CampusDrive: Multi-Tenant SaaS Cloud File Vault
-- Migration 0002: Private Storage Bucket & Tenant-Isolated Storage Policies
-- ============================================================================

-- Create private bucket for all tenant files (never public)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'campusdrive-vault',
  'campusdrive-vault',
  false,
  52428800, -- 50 MB max per file (Supabase Free Tier safe)
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
    'text/csv',
    'application/zip',
    'application/x-zip-compressed'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 52428800;

-- Storage RLS Policies:
-- Every object path MUST follow: "<tenant_id>/<uuid>-<sanitized_filename>"
-- split_part(name, '/', 1) extracts the tenant_id prefix.

CREATE POLICY "storage_select_tenant_member"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'campusdrive-vault'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_tenant_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY "storage_insert_tenant_member"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'campusdrive-vault'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_tenant_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY "storage_delete_tenant_member"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'campusdrive-vault'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_tenant_member(((storage.foldername(name))[1])::uuid)
  );

