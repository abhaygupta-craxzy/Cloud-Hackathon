# CampusDrive Deployment Guide (Zero-Cost Stack)

## 1. Approved Free-Tier Services

- **Frontend & Serverless API**: Vercel Hobby (no credit card required)
- **Database, Auth & Object Storage**: Supabase Free Tier (no credit card required)
- **Source Control**: GitHub Public Repository

## 2. Supabase Setup

1. Create a new Supabase project on the Free tier.
2. In **SQL Editor**, run the migrations in exact order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_storage_policies.sql`
   - `supabase/migrations/0003_compliance_and_features.sql`
   - `supabase/migrations/0004_fix_files_storage_path_unique.sql` *(required for fresh/local installs created from `0001_initial_schema.sql` so multiple deduplicated logical files can share a physical `storage_path`; not needed on existing hosted schemas where `files_storage_path_key` is already absent)*
3. Verify the `campusdrive-vault` storage bucket is private (`public = false`) with a 15 MB limit.

## 3. Vercel Deployment

1. Import the public GitHub repository into Vercel (Hobby plan).
2. Configure environment variables (matching `.env.example`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (Server-only)
   - `NEXT_PUBLIC_APP_URL` (set to your deployed `https://<app>.vercel.app` URL)
   - `ROLL_NUMBER=2500321530004`
   - `PLATFORM_ADMIN_EMAILS`
3. Deploy and verify `GET https://<your-domain>/health` returns HTTP `200` with `roll_no`, `problem: 3`, and `commit`.
