# CampusDrive Security Architecture

## 1. Zero-Trust Tenant Resolution

- The frontend **never** sends `tenant_id` as an authority parameter.
- Every API route calls `getTenantContext()` on the server, which derives `userId` from the signed Supabase Auth session cookie and looks up the user's active `memberships` row (`owner` or `member`) in PostgreSQL.
- If a tenant is `suspended` by a Platform Administrator, all tenant API routes immediately return `403 Workspace suspended`.

## 2. Database Row Level Security (RLS)

Enabled on all 10 tables across `0001_initial_schema.sql` and `0003_compliance_and_features.sql`:
- `is_tenant_member(target_tenant_id)` (`SECURITY DEFINER`, `SET search_path = public`) checks active membership and active tenant status.
- `is_tenant_owner(target_tenant_id)` verifies `role = 'owner'` (with `is_tenant_admin` preserved as an alias).
- `is_platform_admin()` checks `profiles.is_platform_admin = true`.
- `tenant_blobs` and `file_versions` are `SELECT`-only for `authenticated`; all writes go through `service_role`-restricted RPCs (`commit_file_upload`, `restore_file_version`, `delete_file_and_collect_orphans`).

## 3. Private Cloud Storage & File Validation

- Bucket `campusdrive-vault` has `public = false`, a 15 MB per-file limit, and MIME allowlist (`PDF`, `PNG`, `JPG/JPEG`, `DOCX`).
- `validateUploadedFile()` verifies extension, MIME type, extension-to-MIME pairing, and binary magic bytes (including ZIP Central Directory inspection of `[Content_Types].xml` and `word/document.xml` for DOCX without decompression).
- Previews and downloads use short-lived signed URLs (120s for authenticated users; capped to remaining expiry `<= 60s` for share links).

## 4. Share-Link & Invitation Security

- Share links and invitations use 24-byte `crypto.randomBytes` tokens; only the **SHA-256 hash** (`token_hash`) is stored in PostgreSQL.
- Expired or revoked share links return HTTP `410 Gone` with `Cache-Control: no-store`.
- Public `/s/[token]` responses never expose `tenant_id`, `storage_path`, `content_hash`, or `token_hash`.
