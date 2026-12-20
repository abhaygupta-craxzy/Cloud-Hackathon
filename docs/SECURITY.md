# CampusDrive Security Architecture

## 1. Zero-Trust Tenant Resolution

- The frontend **never** sends `tenant_id` as an authority parameter.
- Every API route calls `getTenantContext()` on the server, which derives `userId` from the signed Supabase Auth session cookie and looks up the user's active `memberships` row in PostgreSQL.
- If a tenant is `suspended` by a Platform Administrator, all tenant API routes immediately return `403 Workspace suspended`.

## 2. Database Row Level Security (RLS)

Enabled on all 7 tables in `0001_initial_schema.sql`:
- `is_tenant_member(target_tenant_id)` (`SECURITY DEFINER` function) checks active membership and active tenant status without recursive RLS loops.
- `is_tenant_admin(target_tenant_id)` verifies `role = 'tenant_admin'`.
- `is_platform_admin()` checks `profiles.is_platform_admin = true`.
- Users cannot self-promote to `is_platform_admin` (`profiles_update_self` policy enforces `is_platform_admin` remains unchanged).

## 3. Private Cloud Storage Policies

Defined in `0002_storage_policies.sql`:
- Bucket `campusdrive-vault` has `public = false` and a 50 MB per-file limit.
- `storage.objects` RLS policies extract the first path segment `(storage.foldername(name))[1]` and enforce `public.is_tenant_member(...::uuid)`.
- Downloads and previews use 120-second signed URLs generated only after verifying `file.tenant_id === ctx.tenant.id`.

## 4. Invitation & Credential Security

- Invitations use 24-byte cryptographically random tokens (`crypto.randomBytes(24)`).
- Only the **SHA-256 hash** (`token_hash`) is stored in `public.invitations`.
- `SUPABASE_SERVICE_ROLE_KEY` and `PLATFORM_ADMIN_EMAILS` are strictly server-only environment variables and are never exposed to browser code.

## 5. Cross-Tenant Isolation Verification Checklist

1. Register User A and create **Tenant A (ABES Engineering College)**. Upload `secret_a.pdf`.
2. Register User B and create **Tenant B (Partner Institute)**.
3. Attempt `GET /api/files/<tenant_a_file_id>` while signed in as User B -> returns **404 File not found**.
4. Attempt `DELETE /api/files/<tenant_a_file_id>` while signed in as User B -> returns **404 File not found**.
5. Attempt `GET /api/folders` and `GET /api/activity` as User B -> returns only Tenant B's records.
6. Attempt `GET /api/admin/tenants` as a regular user -> returns **403 Forbidden**.

