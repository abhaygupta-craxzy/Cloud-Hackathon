# CampusDrive — 2–3 Minute Demo Script

1. **Introduction & Problem Statement (0:00 – 0:25)**
   - Open the CampusDrive landing page (`/`).
   - Explain the problem: Colleges and departments need secure cloud file management without deploying separate apps per institution.
   - Show the `/api/health` endpoint returning `roll_no`, `problem: "Problem 3"`, and the live Git `commit` SHA.

2. **Organization Onboarding (0:25 – 0:55)**
   - Register User A and complete **Organization Onboarding** (`/onboarding`) for *ABES Engineering College*.
   - Highlight that starter folders and Tenant Admin permissions are provisioned automatically on the server.

3. **Dashboard & Real-Time Storage Quota (0:55 – 1:25)**
   - Show `/dashboard`: segmented storage breakdown bar, file/folder/member counts, Recharts category chart, and recent activity feed.

4. **File Vault Operations (1:25 – 2:00)**
   - Navigate to `/files`, drag-and-drop a PDF and an image.
   - Demonstrate inline **Preview** (via 120s private signed URL), **Rename**, **Search**, and **Cmd+K Command Palette**.
   - Show `/folders` and `/activity` updating in real time.

5. **Multi-Tenant Isolation Proof (2:00 – 2:45)**
   - Open an incognito window, register User B, and onboard *College B*.
   - Show that User B's vault, folders, and activity logs are completely empty and isolated from ABES Engineering College.
   - Demonstrate that requesting Tenant A's file ID as User B returns `404`.
   - Briefly show `/admin` (Platform Admin) listing both tenants and usage metrics.

