import Link from "next/link";
import {
  ShieldCheck,
  Lock,
  Layers,
  HardDrive,
  ArrowRight,
  Building2,
  FileCheck2,
  Activity,
  CheckCircle2,
  FolderTree,
  Search,
  KeyRound,
  Server,
  Database,
  Cloud,
  Sparkles,
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  Archive,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB] text-slate-900 flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-600/20 group-hover:bg-indigo-700 transition-colors">
              <Layers className="h-5 w-5" />
            </div>
            <span className="font-bold text-lg tracking-tight text-slate-900">
              CampusDrive
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#workflow" className="hover:text-slate-900 transition-colors">
              How It Works
            </a>
            <a href="#architecture" className="hover:text-slate-900 transition-colors">
              Architecture
            </a>
            <a href="#roles" className="hover:text-slate-900 transition-colors">
              Roles &amp; RBAC
            </a>
            <a href="#security" className="hover:text-slate-900 transition-colors">
              Security
            </a>
            <a href="#faq" className="hover:text-slate-900 transition-colors">
              FAQ
            </a>
            <Link
              href="/api/health"
              className="hover:text-slate-900 transition-colors font-mono text-xs bg-slate-100 px-2.5 py-1 rounded-lg"
            >
              /api/health
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-slate-700 hover:text-slate-900 px-3 py-2 rounded-lg transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 text-sm font-semibold bg-slate-900 text-white px-4 py-2 rounded-xl hover:bg-slate-800 transition-all shadow-sm"
            >
              Launch Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* 1. Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/80 px-3.5 py-1 text-xs font-semibold text-indigo-700">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 animate-pulse" />
                Multi-Tenant SaaS Cloud Vault · Problem 3
              </div>

              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.1]">
                One cloud platform. Multiple campuses.{" "}
                <span className="text-indigo-600">Zero data overlap.</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                CampusDrive gives universities, engineering colleges, departments,
                and student organizations their own logically isolated cloud
                file vault on shared infrastructure—enforced by PostgreSQL Row
                Level Security and private signed-URL storage.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 bg-indigo-600 text-white font-semibold text-sm px-5 py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-sm shadow-indigo-600/20"
                >
                  Create Campus Workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 bg-white text-slate-700 border border-slate-200 font-semibold text-sm px-5 py-3 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all"
                >
                  Sign in to Vault
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-200/80">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Isolation
                  </p>
                  <p className="text-sm font-bold text-slate-900 mt-1">
                    PostgreSQL RLS
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Storage
                  </p>
                  <p className="text-sm font-bold text-slate-900 mt-1">
                    120s Signed URLs
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Governance
                  </p>
                  <p className="text-sm font-bold text-slate-900 mt-1">
                    3-Tier RBAC + Audit
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive Multi-Tenant Isolation Blueprint Card */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-900/5">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    <span className="text-xs font-semibold text-slate-700">
                      Shared SaaS Control Plane
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                    tenant_id enforced
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5 mt-4">
                  {/* Tenant A */}
                  <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-indigo-600" />
                        <span className="text-xs font-bold text-slate-900">
                          ABES Engineering
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                        Tenant A
                      </span>
                    </div>
                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center justify-between bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/70">
                        <span className="truncate font-medium">Syllabus_2026.pdf</span>
                        <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                      </div>
                      <div className="flex items-center justify-between bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/70">
                        <span className="truncate font-medium">Cloud_Lab_Manual.docx</span>
                        <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                      </div>
                    </div>
                    <p className="text-[11px] font-mono text-indigo-700/80 truncate">
                      vault/tenant-a/8f3a-...
                    </p>
                  </div>

                  {/* Tenant B */}
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-emerald-600" />
                        <span className="text-xs font-bold text-slate-900">
                          Partner Institute
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                        Tenant B
                      </span>
                    </div>
                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center justify-between bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/70">
                        <span className="truncate font-medium">Research_Grant.xlsx</span>
                        <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                      </div>
                      <div className="flex items-center justify-between bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/70">
                        <span className="truncate font-medium">Campus_Map.png</span>
                        <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                      </div>
                    </div>
                    <p className="text-[11px] font-mono text-emerald-700/80 truncate">
                      vault/tenant-b/2c91-...
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-xl bg-slate-900 text-slate-100 p-3.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Cross-tenant queries blocked at API + PostgreSQL RLS</span>
                  </div>
                  <span className="font-mono text-emerald-400 text-[11px]">403 / 404</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Product Workspace Preview Strip */}
        <section className="border-y border-slate-200 bg-white py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Built for Campus Operations
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight mt-1">
                  Everything an institution needs to store, organize, and audit files
                </h2>
              </div>
              <p className="text-xs text-slate-500 max-w-sm">
                Designed like a commercial cloud drive—with real database metrics,
                keyboard command palette (⌘K), and instant signed-URL previews.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  icon: HardDrive,
                  title: "Segmented Storage Quota",
                  desc: "Live breakdown by Documents, Images, Spreadsheets, Presentations, and Archives against a 500 MB per-campus limit.",
                },
                {
                  icon: FolderTree,
                  title: "Nested Folder Navigation",
                  desc: "Create folders, rename directories, navigate via breadcrumbs, and move files between folders or back to Vault Root.",
                },
                {
                  icon: Search,
                  title: "Instant ⌘K Command Palette",
                  desc: "Jump to any workspace route or search files across your organization in milliseconds using keyboard shortcuts.",
                },
                {
                  icon: Sparkles,
                  title: "Inline Signed-URL Previews",
                  desc: "Preview PDFs, PNG/JPG/WEBP images, and TXT/CSV files directly in a modal powered by 120-second private signed URLs.",
                },
                {
                  icon: KeyRound,
                  title: "Hashed Member Invitations",
                  desc: "Tenant Admins issue 24-byte random invite links stored as SHA-256 hashes—no user can join by guessing a tenant ID.",
                },
                {
                  icon: Activity,
                  title: "Tenant-Scoped Audit Trail",
                  desc: "Every upload, download, rename, move, deletion, folder change, and member update is logged with actor and timestamp.",
                },
              ].map((feat) => (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-slate-200 bg-[#F8F9FB] p-5 hover:bg-white hover:border-indigo-200 transition-all"
                >
                  <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-indigo-600 mb-4 shadow-2xs">
                    <feat.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{feat.title}</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. How It Works (3-Step Flow) */}
        <section id="workflow" className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Onboarding Flow
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight mt-1">
              From sign-up to an isolated campus vault in 3 steps
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                title: "Provision Organization",
                desc: "Register and complete onboarding with your institution name and type. The server creates your tenant record, assigns you as Tenant Admin, and provisions starter folders.",
              },
              {
                step: "02",
                title: "Invite Faculty & Students",
                desc: "Generate single-use, expiring invitation links from the Members console. Invited users join strictly into your tenant with their assigned role.",
              },
              {
                step: "03",
                title: "Upload, Organize & Audit",
                desc: "Drag-and-drop files up to 50 MB into private storage. Backend quota checks, MIME validation, RLS policies, and audit logs protect every action.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3"
              >
                <span className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg bg-indigo-50 text-indigo-700 font-mono text-xs font-bold">
                  STEP {item.step}
                </span>
                <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Cloud Architecture Stack */}
        <section id="architecture" className="bg-white border-y border-slate-200 py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Cloud Computing Architecture
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight mt-1">
                Free-tier cloud stack engineered for multi-tenancy
              </h2>
              <p className="text-sm text-slate-600 mt-2">
                Demonstrating SaaS, multi-tenancy, object storage, RBAC, and
                database-level isolation without paid dependencies.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: Cloud,
                  layer: "Frontend & Edge Proxy",
                  tech: "Next.js 16 + Vercel",
                  desc: "App Router SSR, Tailwind CSS, Recharts analytics, and Next.js proxy.ts session protection.",
                },
                {
                  icon: Server,
                  layer: "API & Authorization",
                  tech: "Route Handlers + Zod",
                  desc: "Server-side session resolution, role checks, quota enforcement, and strict input validation.",
                },
                {
                  icon: Database,
                  layer: "Relational Database",
                  tech: "Supabase PostgreSQL",
                  desc: "7 normalized tables with tenant_id foreign keys, indexes, and Row Level Security policies.",
                },
                {
                  icon: Lock,
                  layer: "Object Storage",
                  tech: "Supabase Storage",
                  desc: "Private campusdrive-vault bucket with tenant-prefixed paths and 120s signed URLs.",
                },
              ].map((card) => (
                <div
                  key={card.layer}
                  className="rounded-2xl border border-slate-200 bg-[#F8F9FB] p-5 space-y-2.5"
                >
                  <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                    <card.icon className="h-4 w-4" />
                  </div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                    {card.layer}
                  </p>
                  <h3 className="text-sm font-bold text-slate-900">{card.tech}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. 3-Tier Role-Based Access Control */}
        <section id="roles" className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Role-Based Access Control
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight mt-1">
              Three distinct privilege tiers enforced on the server
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                role: "Platform Administrator",
                badge: "Global Control Plane",
                color: "border-rose-200 bg-rose-50/40",
                badgeColor: "bg-rose-100 text-rose-700",
                items: [
                  "View all registered campus tenants",
                  "Inspect platform-wide file & storage stats",
                  "Activate or suspend any organization",
                  "Protected via server-only allowlist",
                ],
              },
              {
                role: "Tenant Administrator",
                badge: "Institution Owner",
                color: "border-indigo-200 bg-indigo-50/40",
                badgeColor: "bg-indigo-100 text-indigo-700",
                items: [
                  "Full dashboard & storage analytics",
                  "Invite members & assign tenant roles",
                  "Upload, rename, move & delete any file",
                  "Manage folders, settings & activity logs",
                ],
              },
              {
                role: "Tenant Member",
                badge: "Faculty / Student",
                color: "border-slate-200 bg-white",
                badgeColor: "bg-slate-100 text-slate-700",
                items: [
                  "Browse accessible folders & files",
                  "Upload files within campus quota",
                  "Preview & download via signed URLs",
                  "Manage own uploaded documents",
                ],
              },
            ].map((tier) => (
              <div
                key={tier.role}
                className={`rounded-2xl border p-6 space-y-4 ${tier.color}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">{tier.role}</h3>
                  <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${tier.badgeColor}`}>
                    {tier.badge}
                  </span>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-700">
                  {tier.items.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Security & Supported Formats */}
        <section id="security" className="bg-white border-y border-slate-200 py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-5">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Defense-in-Depth Security
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
                Isolation enforced at every layer, not just the UI
              </h2>
              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                {[
                  {
                    title: "No Client-Trusted Tenant IDs",
                    desc: "All API routes derive tenant_id from the server-side Supabase Auth session.",
                  },
                  {
                    title: "PostgreSQL RLS Policies",
                    desc: "Direct database queries are filtered by is_tenant_member(tenant_id).",
                  },
                  {
                    title: "Private Bucket Enforcement",
                    desc: "Zero public file URLs; storage objects require valid tenant membership + signed URLs.",
                  },
                  {
                    title: "Backend Quota & MIME Guards",
                    desc: "Uploads validate MIME type, 50 MB file cap, and remaining tenant storage before write.",
                  },
                ].map((sec) => (
                  <div
                    key={sec.title}
                    className="rounded-xl border border-slate-200 bg-[#F8F9FB] p-4"
                  >
                    <h3 className="text-xs font-bold text-slate-900">{sec.title}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{sec.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-[#F8F9FB] p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Supported File Formats</h3>
              <p className="text-xs text-slate-500">
                Validated server-side against an explicit MIME allowlist (50 MB max per file).
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {[
                  { icon: FileText, label: "PDF, DOC, DOCX, TXT" },
                  { icon: FileSpreadsheet, label: "XLS, XLSX, CSV" },
                  { icon: ImageIcon, label: "PNG, JPG, JPEG, WEBP" },
                  { icon: Archive, label: "PPT, PPTX, ZIP" },
                ].map((fmt) => (
                  <div
                    key={fmt.label}
                    className="flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2.5 font-medium text-slate-700"
                  >
                    <fmt.icon className="h-4 w-4 text-indigo-600 shrink-0" />
                    <span className="truncate">{fmt.label}</span>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span>Default Campus Quota</span>
                <span className="font-mono font-bold text-slate-900">500 MB / Tenant</span>
              </div>
            </div>
          </div>
        </section>

        {/* 7. FAQ Section */}
        <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
          <div className="text-center mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Technical FAQ
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight mt-1">
              How CampusDrive handles multi-tenancy
            </h2>
          </div>

          <div className="space-y-4">
            {[
              {
                q: "Can a user from College A access a file ID belonging to College B?",
                a: "No. Every API route verifies file.tenant_id against the caller's server-resolved tenant membership and returns HTTP 404 for cross-tenant IDs. PostgreSQL RLS and private Storage policies enforce the same boundary.",
              },
              {
                q: "How do users join an existing organization?",
                a: "Only via a cryptographically random invitation link generated by a Tenant Administrator. Tokens are stored as SHA-256 hashes with an expiration date and email check.",
              },
              {
                q: "Are uploaded files publicly accessible via URL?",
                a: "Never. The campusdrive-vault bucket is configured as private (public = false). Previews and downloads use 120-second signed URLs minted on demand after authorization.",
              },
              {
                q: "Does CampusDrive run entirely on free-tier cloud services?",
                a: "Yes. The frontend and backend run on Vercel Hobby (Free Tier), and PostgreSQL, Auth, and Storage run on Supabase Free Tier with zero paid dependencies.",
              },
            ].map((item) => (
              <div
                key={item.q}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1.5"
              >
                <h3 className="text-sm font-bold text-slate-900">{item.q}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 8. Final CTA Banner */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
          <div className="rounded-3xl bg-slate-950 text-white p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Ready to provision your campus vault?
              </h2>
              <p className="text-sm text-slate-300">
                Create an isolated organization workspace in under 30 seconds or
                inspect the live health endpoint.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
              >
                Sign In
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-indigo-600" />
            <span>
              CampusDrive · ABES Engineering College Cloud Hackathon 2026 (25VA302)
            </span>
          </div>
          <div className="flex items-center gap-5">
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" /> Free-Tier Cloud Architecture
            </span>
            <Link href="/login" className="hover:text-slate-900">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-slate-900">
              Register
            </Link>
            <Link href="/api/health" className="font-mono hover:text-slate-900">
              /api/health
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
