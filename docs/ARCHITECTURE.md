# CampusDrive System Architecture

## 1. High-Level Architecture

CampusDrive uses a shared multi-tenant SaaS architecture deployed on **Vercel** (Next.js App Router + Route Handlers) and **Supabase** (PostgreSQL + Auth + Private Storage).

```
Users (Browser)
   │
   ▼
Next.js 16 Frontend + proxy.ts (Session Refresh & Route Protection)
   │
   ▼
Next.js Route Handlers (/api/*) + Zod Validation
   │
   ▼
Tenant Authorization Layer (getTenantContext() from server session)
   │
   ├──────────────────────────┐
   ▼                          ▼
Supabase PostgreSQL       Supabase Storage
(RLS + tenant_id)         (Private bucket: campusdrive-vault)
   │                          │
   └──────────┬───────────────┘
              ▼
   Logically Isolated Tenant Workspace
```

## 2. Multi-Tenancy Model

CampusDrive implements the **Shared Database, Shared Schema with Logical Tenant Isolation** pattern:
- Every tenant-owned table (`memberships`, `folders`, `files`, `activity_logs`, `invitations`) includes a mandatory `tenant_id UUID NOT NULL REFERENCES tenants(id)`.
- Every storage object is stored under `<tenant_id>/<uuid>-<sanitized_filename>` inside the private `campusdrive-vault` bucket.
- No organization can query, preview, download, modify, or delete resources belonging to another organization.

## 3. Data Flow

1. **Authentication**: Users sign in via Supabase Auth (`@supabase/ssr`). Cookies are refreshed on every request by `src/proxy.ts`.
2. **Server-Side Context Resolution**: `getTenantContext()` (`src/lib/auth/context.ts`) reads the authenticated user from Supabase Auth and resolves their active `membership` and `tenant` directly from PostgreSQL.
3. **File Upload**:
   - `POST /api/files` validates MIME type and 50 MB size limit.
   - Queries total `file_size` for `ctx.tenant.id` and verifies `used + file.size <= tenant.storage_limit`.
   - Uploads bytes to `campusdrive-vault/<tenant_id>/<uuid>-<name>`.
   - Records metadata in `public.files` and writes an entry to `public.activity_logs`.
4. **File Preview / Download**:
   - `GET /api/files/[id]` verifies `file.tenant_id === ctx.tenant.id`.
   - Generates a 120-second signed URL from Supabase Storage.

## 4. Database Schema

Defined in `supabase/migrations/0001_initial_schema.sql`:
- `tenants`
- `profiles`
- `memberships`
- `folders`
- `files`
- `activity_logs`
- `invitations`

