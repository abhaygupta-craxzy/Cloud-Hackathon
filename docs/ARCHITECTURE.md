# CampusDrive System Architecture

## 1. High-Level Architecture

CampusDrive uses a shared multi-tenant SaaS architecture deployed on **Vercel** (Next.js 16 App Router + Serverless Route Handlers) and **Supabase** (PostgreSQL + Auth + Private Storage).

```
Users (Browser: System / Light / Dark Dual-Theme UI)
   │
   ▼
Next.js 16 Frontend + src/proxy.ts (Session Refresh & Route Guard)
   │
   ▼
Next.js Route Handlers (/api/*, /health, /s/[token]) + Zod + File Validation
   │
   ▼
Tenant Authorization Layer (getTenantContext() from server session)
   │
   ├──────────────────────────┐
   ▼                          ▼
Supabase PostgreSQL       Supabase Storage
(RLS + Atomic RPCs)       (Private bucket: campusdrive-vault)
   │                          │
   └──────────┬───────────────┘
              ▼
   Logically Isolated Tenant Workspace (15 MB Quota)
```

## 2. Multi-Tenancy & Role Model

CampusDrive implements the **Shared Database, Shared Schema with Logical Tenant Isolation** pattern:
- Every tenant-owned table (`memberships`, `folders`, `files`, `file_versions`, `tenant_blobs`, `share_links`, `activity_logs`, `invitations`) includes a mandatory `tenant_id UUID NOT NULL REFERENCES tenants(id)`.
- Roles: `owner` (workspace creator/administrator) and `member`.
- Every storage object is stored under `<tenant_id>/<uuid>-<sanitized_filename>` inside the private `campusdrive-vault` bucket.
- No organization can query, preview, download, restore, share, modify, or delete resources belonging to another organization.

## 3. Core Data Flows

1. **Authentication & Theme Sync**: Users sign in via Supabase Auth (`@supabase/ssr`). `src/proxy.ts` refreshes session cookies and guards protected routes. `ThemeProvider` applies `system` / `light` / `dark` from `localStorage` before paint and syncs `profiles.theme_preference` via `PATCH /api/settings/theme`.
2. **Server-Side Context Resolution**: `getTenantContext()` (`src/lib/auth/context.ts`) resolves the user's active `membership` and `tenant` directly from PostgreSQL—never trusting client-supplied `tenant_id`.
3. **File Upload, Deduplication, Quota & Versioning (`POST /api/files`)**:
   - `validateUploadedFile()` enforces `15 MB` max size, `.pdf`/`.png`/`.jpg`/`.jpeg`/`.docx` extensions, MIME pairing, and binary magic bytes (including ZIP Central Directory inspection for DOCX).
   - Computes SHA-256 hash and uploads to a unique path in `campusdrive-vault`.
   - Calls `commit_file_upload` RPC (`FOR UPDATE` tenant lock): reuses existing `tenant_blobs` row if identical content exists in the tenant (`0` extra physical bytes), or checks `used + file_size <= 15 MB` (returning `403` with exact `usedBytes`, `requestedBytes`, `availableBytes`, `quotaBytes`).
   - Creates a new `file_versions` entry, retains only the latest `3` versions, and returns `orphan_paths` for immediate Storage cleanup.
4. **Version Restoration (`POST /api/files/[id]/restore`)**:
   - Calls `restore_file_version` RPC (`FOR UPDATE`), creating a new latest version pointing to the historical `blob_id` without consuming extra physical quota.
5. **Expiring Share Links (`POST /api/files/[id]/share` & `GET /s/[token]`)**:
   - Stores SHA-256 `token_hash` with `10-minute` expiry. `GET /s/[token]` returns `410 Gone` if expired or revoked, or redirects (`302`) to a short-lived signed Storage URL capped to remaining link lifetime.
6. **File Preview / Download (`GET /api/files/[id]`)**:
   - Verifies `file.tenant_id === ctx.tenant.id`, strips `storage_path` from JSON responses, and issues a 120-second signed URL for inline PDF/PNG/JPEG previews or downloads.

## 4. Database Schema

Defined across `supabase/migrations/0001_initial_schema.sql`, `0002_storage_policies.sql`, and `0003_compliance_and_features.sql`:
- `tenants`, `profiles`, `memberships`, `folders`, `files`, `file_versions`, `tenant_blobs`, `share_links`, `activity_logs`, `invitations`.
