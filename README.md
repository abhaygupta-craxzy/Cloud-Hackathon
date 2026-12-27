# CampusDrive — Multi-Tenant SaaS Cloud File Vault

## 1. Project Overview

- **Project Name**: CampusDrive
- **Student Name**: Abhay Gupta
- **University Roll Number**: `2500321530004`
- **Problem Chosen**: Problem 3 — CampusDrive (Cloud Hackathon 2026, Fundamental Cloud Computing `25VA302`)
- **Summary**: Multi-tenant SaaS cloud file vault with isolated workspaces, 15 MB quotas, versioning, and expiring links.

---

## 2. System Parameters

All mandatory hackathon system parameters are centralized in [`src/config/system.ts`](src/config/system.ts):

| Parameter | Required Value | Constant in `src/config/system.ts` |
|---|---|---|
| Tenant storage quota | **15 MB** (`15,728,640` bytes) | `TENANT_QUOTA_BYTES` |
| Share-link expiry | **10 minutes** (`600` seconds) | `SHARE_LINK_EXPIRY_MINUTES` / `SHARE_LINK_EXPIRY_MS` |
| Maximum file versions kept | **3** (older versions auto-deleted) | `MAX_FILE_VERSIONS` |
| Allowed file types | **PDF, PNG, JPG/JPEG, DOCX** | `ALLOWED_FILE_EXTENSIONS`, `ALLOWED_MIME_TYPES` |

---

## 3. Technical Architecture

![CampusDrive Architecture Diagram](./docs/architecture-diagram.png)

| Layer | Technology & Hosting | Service Model | Why |
|---|---|---|---|
| **Frontend (UI)** | Next.js 16 App Router, React 19, Tailwind CSS v4, Recharts on **Vercel Hobby** | **PaaS** | Zero-config serverless SSR/static hosting with automatic HTTPS and Git deploys. |
| **Backend (API)** | Stateless Next.js Route Handlers + Zod + `proxy.ts` on **Vercel Serverless Functions** | **PaaS / FaaS** | Scales on demand per request with no persistent local disk state. |
| **Database & Auth** | **Supabase PostgreSQL** (RLS, `SECURITY DEFINER` RPCs) + **Supabase Auth** | **PaaS / BaaS** | Managed Postgres with Row Level Security for strict multi-tenant data isolation. |
| **Object Storage** | **Supabase Storage** (private `campusdrive-vault` bucket + signed URLs) | **IaaS / Managed Object Storage** | Durable off-server blob storage; stateless app servers never write files to local disk. |

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) and [`docs/SECURITY.md`](./docs/SECURITY.md) for full details.

---

## 4. Proof of Zero Cost

- **Vercel Hobby**: Free personal plan (no credit/debit card entered).
- **Supabase Free Tier**: Free plan (500 MB Postgres, 1 GB file storage, 5 GB egress; no card entered).
- **GitHub Public Repository**: Free public hosting.
- **Confirmation**: No credit or debit card was entered on any platform, and no paid or pay-as-you-go plan was started.

---

## 5. Scaling to 800 Users

- **What happens at 800 concurrent users**:
  - **What fails first**:
    1. **Supabase Free Postgres connection pool / concurrent RPCs**: 800 simultaneous uploads or dashboard queries can exhaust direct Postgres connections or contend on the `tenants ... FOR UPDATE` row lock if all 800 users belong to a single tenant.
    2. **Supabase Free Storage Egress (5 GB/month)**: Repeated downloads/previews of large PDFs by 800 users will hit the 5 GB monthly egress cap before compute limits are reached.
  - **How elasticity handles it**:
    - **Stateless Vercel Serverless Functions** scale horizontally across isolated function instances automatically for API requests.
    - **PgBouncer / Supavisor transaction pooling** multiplexes hundreds of serverless connections onto a bounded Postgres pool.
    - **Short-lived Signed URLs** offload heavy file byte transfers directly from Next.js API servers to Supabase Storage's CDN/object layer.

---

## 6. Setup and API

### Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure all environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL`
   - `ROLL_NUMBER`
   - `GITHUB_COMMIT_SHA`
   - `PLATFORM_ADMIN_EMAILS`
3. Run SQL migrations in Supabase SQL Editor in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_storage_policies.sql`
   - `supabase/migrations/0003_compliance_and_features.sql`
4. Start the development server:
   ```bash
   npm run dev
   ```

### API Endpoints

- `GET /health` & `GET /api/health` — Mandatory hackathon health check (`{ roll_no, problem: 3, commit }`)
- `POST /api/auth/register` — Account registration
- `GET /api/auth/session` — Server-resolved user, tenant, membership, and usage context
- `POST /api/onboarding` — Create isolated tenant workspace (creator becomes `owner`)
- `POST /api/invitations/accept` — Accept SHA-256 invitation token
- `GET /api/tenants/[id]/usage` — Tenant quota usage, deduplication savings, file & version counts
- `GET, POST /api/files` — List/search/filter files; upload with extension/MIME/magic-byte validation, SHA-256 dedup, 15 MB quota, and 3-version retention
- `GET, PATCH, DELETE /api/files/[id]` — Signed URL preview/download, rename/move, atomic delete with orphan blob cleanup
- `GET /api/files/[id]/versions` — List retained versions (newest-to-oldest)
- `GET /api/files/[id]/versions/[versionId]` — Signed URL for a specific version
- `POST /api/files/[id]/restore` — Restore a historical version as the new latest version
- `GET, POST /api/files/[id]/share` — List active share links; create 10-minute hashed share link
- `DELETE /api/files/[id]/share/[shareId]` — Revoke share link
- `GET /s/[token]` — Public share download endpoint (returns HTTP `410 Gone` when expired/revoked)
- `GET, POST /api/folders` & `PATCH, DELETE /api/folders/[id]` — Folder management
- `GET, POST /api/members` & `PATCH, DELETE /api/members/[id]` — `owner`/`member` RBAC & invitations
- `GET /api/activity` — Tenant-scoped audit logs (`upload`, `download`, `share`, `restore`, `delete`)
- `GET /api/dashboard` — Tenant metrics, category breakdown, and retained-blob storage analytics
- `PATCH /api/settings` & `PATCH /api/settings/theme` — Workspace profile and `system`/`light`/`dark` theme persistence
- `GET, PATCH /api/admin/tenants` — Platform administrator tenant management

### Known Limitations

- **Storage analytics**: `Current Retained Storage by Blob Creation Date` reflects cumulative physical bytes of currently retained blobs by creation date; historical snapshots of deleted or evicted versions are not stored.
- **Orphan cleanup**: If Storage object deletion fails after a DB commit due to a transient error, it is logged to stderr without a persistent retry queue.
- **Share access counter**: `share_links.access_count` uses a non-atomic `UPDATE` on `/s/[token]`.

---

## 7. Important Links

- **Live Demo**: `[Add deployed Vercel URL before submission]`
- **Health Endpoint**: `[Add deployed URL]/health`
- **GitHub Repository**: `[Add public GitHub repository URL]`
- **Demo Video**: `[Add unlisted YouTube or Drive URL]`

---

## 8. Declaration and AI Tools Used

I declare that this project is my own individual work completed for Cloud Hackathon 2026 (Problem 3: CampusDrive), and I can explain every file and architectural decision during the viva.