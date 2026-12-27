# CampusDrive — 2–3 Minute Demo Script

1. **Introduction & Health Check (0:00 – 0:25)**
   - Open the CampusDrive landing page (`/`), toggle between **Light** (Frosted White) and **Dark** (True Black Atmospheric Glassmorphism) themes.
   - Explain the problem: Colleges and clubs need isolated cloud file vaults without deploying separate apps per institution.
   - Open `/health` showing `{ roll_no, problem: 3, commit }`.

2. **Organization Onboarding & RBAC (0:25 – 0:55)**
   - Register User A and complete **Organization Onboarding** (`/onboarding`) for *ABES CSE Department*.
   - Highlight that starter folders and `owner` permissions are provisioned server-side with a `15 MB` quota.

3. **Dashboard, Quota & Analytics (0:55 – 1:20)**
   - Show `/dashboard`: segmented storage breakdown, deduplication savings, Recharts `Current Retained Storage by Blob Creation Date` and category charts, and recent activity.

4. **Upload, Deduplication, Versioning & Share Links (1:20 – 2:15)**
   - In `/files`, upload a PDF (`syllabus.pdf`) and demonstrate **inline PDF preview** (120s signed URL).
   - Upload an identical file to show **SHA-256 deduplication** (`0 B` extra physical storage).
   - Upload updated versions of `syllabus.pdf` (v2, v3, v4) and open **Version History** to show 3-version retention and **Restore**.
   - Click **Share** to generate a **10-minute expiring share link** (`/s/[token]`), test access, and demonstrate **Revoke** (`410 Gone`).
   - Show `/settings` theme selector (`System / Light / Dark`) and `/activity` audit log (`upload`, `download`, `share`, `restore`, `delete`).

5. **Multi-Tenant Isolation Proof (2:15 – 2:50)**
   - In an incognito window, register User B and onboard *Partner Club*.
   - Show User B's workspace is completely isolated and requesting Tenant A's file ID returns `404`.
