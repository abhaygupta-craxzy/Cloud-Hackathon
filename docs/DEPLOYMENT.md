# CampusDrive Deployment Guide (Free-Tier Cloud Stack)

## 1. Cloud Services Used

| Layer | Service | Plan |
| --- | --- | --- |
| Frontend & SSR | Vercel | Hobby (Free Tier) |
| Backend APIs | Vercel Serverless Functions (Next.js Route Handlers) | Hobby (Free Tier) |
| Database | Supabase PostgreSQL (with RLS) | Free Tier |
| Authentication | Supabase Auth (Email + Password) | Free Tier |
| File Storage | Supabase Storage (Private Bucket + Signed URLs) | Free Tier |

## 2. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_storage_policies.sql`
3. Verify in **Storage** that the `campusdrive-vault` bucket exists and is marked **Private** (`Public = false`).
4. Copy `Project URL`, `anon public` key, and `service_role` key from **Project Settings -> API**.

## 3. Environment Variables

Configure these in `.env.local` (for local development) and in **Vercel -> Project Settings -> Environment Variables**:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (Server-only)
- `NEXT_PUBLIC_APP_URL` (e.g. `https://your-app.vercel.app`)
- `ROLL_NUMBER` (Your university roll number)
- `PLATFORM_ADMIN_EMAILS` (Comma-separated admin emails)

## 4. Vercel Deployment

1. Push the repository to GitHub from your personal account.
2. Import the repository in Vercel.
3. Add the environment variables above and click **Deploy**.
4. Vercel automatically injects `VERCEL_GIT_COMMIT_SHA`, which powers `GET /api/health`.

## 5. Health Endpoint Verification

Visit `https://your-app.vercel.app/api/health` and confirm it returns HTTP `200` with:
```json
{
  "roll_no": "YOUR_ROLL_NUMBER",
  "problem": "Problem 3",
  "commit": "abc1234",
  "status": "ok"
}
```

