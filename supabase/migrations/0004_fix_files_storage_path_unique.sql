-- ============================================================================
-- CampusDrive: Migration 0004 — Allow Deduplicated Files to Share Storage Path
-- ============================================================================
-- Multiple logical files within a tenant can reference the same deduplicated
-- physical blob in tenant_blobs (where storage_path remains UNIQUE).
-- Dropping the legacy UNIQUE constraint on files.storage_path unblocks
-- cross-filename deduplication within a tenant.
-- ============================================================================

ALTER TABLE public.files
  DROP CONSTRAINT IF EXISTS files_storage_path_key;
