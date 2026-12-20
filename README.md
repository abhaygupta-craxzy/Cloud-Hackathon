# CampusDrive — Multi-Tenant SaaS Cloud File Vault

> **One cloud platform. Multiple campuses. Completely isolated workspaces.**

Developed for **ABES Engineering College Cloud Hackathon 2026 — Fundamental Cloud Computing (25VA302)** (Problem 3).

## Overview

CampusDrive is a multi-tenant Software-as-a-Service (SaaS) cloud file vault designed for universities, engineering colleges, departments, and student organizations. Instead of deploying separate infrastructure for each institution, CampusDrive runs on a shared cloud control plane with strict logical tenant isolation at the API, PostgreSQL Row Level Security (RLS), and private cloud storage layers.

## Key Features

- **Multi-Tenant Organization Onboarding**: Institutions provision an isolated workspace with starter folders and automatic Tenant Administrator assignment.
- **Zero-Trust Tenant Isolation**: Tenant context is resolved exclusively from the authenticated server-side session (`tenant_id` from client requests is never trusted).
- **Private Cloud File Vault**: Drag-and-drop uploads to a private Supabase Storage bucket (`<tenant_id>/<uuid>-<filename>`), inline preview (PDF, images, text/CSV), signed-URL downloads (120s TTL), rename, search, filter, sort, and safe deletion.
- **Folder Hierarchy**: Nested folder creation, breadcrumb navigation, and scoped file organization.
- **Real-Time Storage Quota Enforcement**: Backend calculates current tenant storage usage before accepting uploads against the 500 MB per-tenant quota.
- **3-Tier Role-Based Access Control (RBAC)**:
  - **Platform Administrator**: Global tenant registry, platform usage metrics, tenant activation/suspension.
  - **Tenant Administrator**: Workspace settings, member invitations (hashed tokens), role management, file/folder administration, activity logs.
  - **Tenant Member**: File viewing, searching, previewing, downloading, and uploading.
- **Audit Activity Logs**: Tenant-scoped audit trail for uploads, downloads, renames, deletions, folder creation, and member invitations.
- **Mandatory Health Endpoint**: `GET /api/health` returning `roll_no`, `problem`, and live Git `commit` SHA.

## Technology Stack

- **Frontend**: Next.js 16 (App Router), TypeScript, Tailwind CSS, Lucide Icons, Recharts
- **Backend**: Next.js Route Handlers, Zod validation, Next.js `proxy.ts` session guard
- **Database & Auth**: Supabase PostgreSQL (with RLS) + Supabase Auth
- **Storage**: Supabase Storage (private bucket + short-lived Signed URLs)
- **Deployment**: Vercel (Free Tier) + Supabase (Free Tier)

## Local Setup

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure your Supabase credentials and `ROLL_NUMBER`.
3. Run the SQL migrations in Supabase SQL Editor in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_storage_policies.sql`
4. Start the development server:
   ```bash
   npm run dev
   ```

## API Endpoints

- `GET /api/health` — Hackathon health check (`roll_no`, `problem`, `commit`)
- `GET /api/auth/session` — Authenticated user and resolved tenant context
- `POST /api/onboarding` — Provision a new organization workspace
- `POST /api/invitations/accept` — Accept a tenant invitation token
- `GET /api/dashboard` — Real-time tenant metrics, storage breakdown, recent files & activity
- `GET, POST /api/files` — List/search/filter/upload files with server-side quota enforcement
- `GET, PATCH, DELETE /api/files/[id]` — Signed URL preview/download, rename/move, delete
- `GET, POST /api/folders` — List and create folders
- `PATCH, DELETE /api/folders/[id]` — Rename or delete folders
- `GET, POST /api/members` — List members and issue hashed invitation tokens
- `PATCH, DELETE /api/members/[id]` — Update member role or remove member
- `GET /api/activity` — Tenant-scoped audit logs
- `PATCH /api/settings` — Update organization profile
- `GET, PATCH /api/admin/tenants` — Platform administrator tenant management

## Verification & Testing

- `npx tsc --noEmit` — TypeScript typecheck
- `npm run lint` — ESLint check
- `npm run build` — Production Next.js build
- See [docs/SECURITY.md](./docs/SECURITY.md) for cross-tenant isolation test verification steps.