import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  FolderOpen,
  HardDrive,
  History,
  Image as ImageIcon,
  Layers,
  Lock,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";

export default function LandingPage() {
  return (
    <div className="min-h-screen atmospheric-canvas text-[var(--text-main)] flex flex-col">
      {/* Navigation Bar */}
      <header className="sticky top-0 z-40 glass-nav border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center border border-[var(--border-strong)]"
              style={{
                backgroundColor: "var(--accent-primary-tint)",
                color: "var(--accent-primary)",
              }}
            >
              <Layers className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-tight">CampusDrive</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-[var(--text-secondary)]">
            <a href="#features" className="hover:text-[var(--text-main)] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[var(--text-main)] transition-colors">
              Workflow
            </a>
            <a href="#security" className="hover:text-[var(--text-main)] transition-colors">
              Security
            </a>
            <Link href="/health" className="hover:text-[var(--text-main)] transition-colors font-mono">
              /health
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="hidden sm:block">
              <ThemeSwitcher compact />
            </div>
            <Link
              href="/login"
              className="px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-[var(--bg-recessed)] transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-all shadow-xs hover:opacity-95"
              style={{ backgroundColor: "var(--accent-primary)" }}
            >
              Get Started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--glass-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] backdrop-blur-md">
              <ShieldCheck className="h-3.5 w-3.5" style={{ color: "var(--accent-security)" }} />
              Multi-Tenant SaaS File Vault · ABES Cloud Hackathon 2026
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-[-0.03em] leading-[1.06]">
              Isolated cloud vaults for{" "}
              <span className="text-[var(--text-secondary)]">every campus team.</span>
            </h1>

            <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-2xl mx-auto leading-relaxed">
              Give university departments, clubs, and research labs private cloud storage on one
              stateless platform—with strict RLS isolation, 15 MB measured quotas, SHA-256
              deduplication, 3-version history, and 10-minute expiring share links.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/register"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white transition-all shadow-sm hover:opacity-95"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--glass-surface)] px-6 py-3 text-sm font-semibold text-[var(--text-main)] hover:bg-[var(--bg-recessed)] transition-all"
              >
                Explore Architecture
              </a>
            </div>
          </div>

          {/* Realistic Product Showcase (App Window Representation) */}
          <div className="mt-14 glass-elevated rounded-3xl overflow-hidden max-w-5xl mx-auto">
            {/* Window Title Bar */}
            <div className="px-4 sm:px-6 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-recessed)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--border-strong)]" />
                <span className="ml-2 text-xs font-mono text-[var(--text-muted)] truncate">
                  campusdrive.app / files · ABES CSE Department
                </span>
              </div>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0"
                style={{
                  backgroundColor: "var(--accent-security-tint)",
                  color: "var(--accent-security)",
                }}
              >
                <Lock className="h-3 w-3" />
                Tenant Isolated
              </span>
            </div>

            {/* Simulated App Shell Body */}
            <div className="grid md:grid-cols-12">
              {/* Mini Sidebar */}
              <div className="hidden md:flex md:col-span-3 border-r border-[var(--border-subtle)] p-4 flex-col justify-between bg-[var(--bg-primary)]">
                <div className="space-y-1">
                  {[
                    { label: "Overview", icon: Layers, active: false, accent: "var(--accent-dashboard)" },
                    { label: "My Files", icon: FileText, active: true, accent: "var(--accent-files)", tint: "var(--accent-files-tint)" },
                    { label: "Folders", icon: FolderOpen, active: false, accent: "var(--accent-folders)" },
                    { label: "Members", icon: Users, active: false, accent: "var(--accent-members)" },
                    { label: "Activity", icon: Clock, active: false, accent: "var(--accent-activity)" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium"
                      style={
                        item.active
                          ? { backgroundColor: item.tint, color: "var(--text-main)" }
                          : { color: "var(--text-secondary)" }
                      }
                    >
                      <item.icon className="h-3.5 w-3.5" style={{ color: item.active ? item.accent : "var(--text-muted)" }} />
                      {item.label}
                    </div>
                  ))}
                </div>

                <div className="surface-recessed rounded-xl p-3 space-y-2 mt-6">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold">Vault Storage</span>
                    <span className="font-mono text-[var(--text-muted)] tabular-nums">42%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--border-subtle)] overflow-hidden">
                    <div className="h-full w-[42%] rounded-full" style={{ backgroundColor: "var(--accent-storage)" }} />
                  </div>
                  <p className="text-[10px] text-[var(--text-muted)] tabular-nums">6.3 MB of 15.0 MB used</p>
                </div>
              </div>

              {/* Main Vault Preview */}
              <div className="md:col-span-9 p-4 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">Academic Documents</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      PDF, PNG, JPG, DOCX · Deduplicated &amp; Versioned
                    </p>
                  </div>
                  <span
                    className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
                    style={{ backgroundColor: "var(--accent-files)" }}
                  >
                    + Upload File
                  </span>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] bg-[var(--bg-recessed)]">
                  {[
                    {
                      name: "CS-25VA302-Syllabus.pdf",
                      size: "1.8 MB",
                      ver: "3v",
                      icon: FileText,
                      accent: "var(--accent-storage)",
                      tint: "var(--accent-storage-tint)",
                      badge: "Preview · Share · v3",
                    },
                    {
                      name: "Lab-Architecture-Diagram.png",
                      size: "2.4 MB",
                      ver: "2v",
                      icon: ImageIcon,
                      accent: "var(--accent-dashboard)",
                      tint: "var(--accent-dashboard-tint)",
                      badge: "Deduplicated (0 B extra)",
                    },
                    {
                      name: "Project-Guidelines.docx",
                      size: "2.1 MB",
                      ver: "1v",
                      icon: FileText,
                      accent: "var(--accent-files)",
                      tint: "var(--accent-files-tint)",
                      badge: "10-min Share Ready",
                    },
                  ].map((row) => (
                    <div key={row.name} className="px-3.5 py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: row.tint, color: row.accent }}
                        >
                          <row.icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold truncate">{row.name}</span>
                            <span
                              className="rounded px-1.5 py-0.5 text-[10px] font-mono font-semibold"
                              style={{ backgroundColor: "var(--accent-files-tint)", color: "var(--accent-files)" }}
                            >
                              {row.ver}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)]">{row.badge}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums hidden sm:inline">
                          {row.size}
                        </span>
                        <Eye className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        <Share2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        <History className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bento Feature Storytelling */}
        <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-[var(--border-subtle)]">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Engineered for measured multi-tenancy
            </h2>
            <p className="text-sm text-[var(--text-secondary)] mt-2">
              Every rule from concurrency-safe quotas to version eviction runs inside PostgreSQL transactions and private object storage.
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            {/* Wide Card 1: Concurrency-Safe Quota */}
            <div className="lg:col-span-2 glass-card card-interactive rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2 max-w-lg">
                  <div
                    className="h-10 w-10 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: "var(--accent-storage-tint)", color: "var(--accent-storage)" }}
                  >
                    <HardDrive className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold">Concurrency-Safe 15 MB Quota Enforcement</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Simultaneous uploads are serialized per tenant via PostgreSQL <code className="font-mono">FOR UPDATE</code> row locks. Over-quota requests reject before committing with exact byte metrics.
                  </p>
                </div>
              </div>
              <div className="surface-recessed rounded-xl p-3.5 font-mono text-[11px] text-[var(--text-secondary)] overflow-x-auto">
                <span style={{ color: "var(--accent-members)" }}>HTTP 403</span>{" "}
                {"{ usedBytes: 14680064, requestedBytes: 2097152, availableBytes: 1048576, quotaBytes: 15728640 }"}
              </div>
            </div>

            {/* Card 2: SHA-256 Deduplication */}
            <div className="glass-card card-interactive rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div
                  className="h-10 w-10 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: "var(--accent-dashboard-tint)", color: "var(--accent-dashboard)" }}
                >
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold">SHA-256 Deduplication</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Identical files within a tenant reuse one physical blob in <code className="font-mono">tenant_blobs</code> and count once toward quota, with trigger-maintained reference counts.
                </p>
              </div>
              <div className="surface-recessed rounded-xl p-3 flex items-center justify-between text-xs">
                <span className="text-[var(--text-secondary)]">Duplicate upload cost</span>
                <span className="font-mono font-bold" style={{ color: "var(--accent-security)" }}>
                  0 B physical
                </span>
              </div>
            </div>

            {/* Card 3: 3-Version Retention */}
            <div className="glass-card card-interactive rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div
                  className="h-10 w-10 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: "var(--accent-files-tint)", color: "var(--accent-files)" }}
                >
                  <History className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold">3-Version History &amp; Restore</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Re-uploading an existing filename creates a new version, retains the latest 3, auto-evicts older blobs, and restores historical versions cleanly.
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="rounded-md px-2 py-1 border border-[var(--border-strong)]" style={{ backgroundColor: "var(--accent-files-tint)", color: "var(--accent-files)" }}>
                  v4 Current
                </span>
                <span className="rounded-md px-2 py-1 surface-recessed text-[var(--text-secondary)]">v3</span>
                <span className="rounded-md px-2 py-1 surface-recessed text-[var(--text-secondary)]">v2</span>
                <span className="text-[var(--text-muted)] line-through">v1</span>
              </div>
            </div>

            {/* Wide Card 4: 10-Minute Expiring Share Links */}
            <div className="lg:col-span-2 glass-card card-interactive rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2 max-w-xl">
                <div
                  className="h-10 w-10 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: "var(--accent-folders-tint)", color: "var(--accent-folders)" }}
                >
                  <Clock className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-bold">10-Minute Expiring Share Links</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Share links store only SHA-256 token hashes, pin to the shared version, cap signed Storage URLs to the remaining 10-minute window, and return <code className="font-mono">HTTP 410 Gone</code> once expired or revoked.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="surface-recessed rounded-xl p-3 flex items-center justify-between">
                  <span className="font-mono text-[var(--text-secondary)]">GET /s/[token] (&lt;10m)</span>
                  <span className="font-mono font-semibold" style={{ color: "var(--accent-security)" }}>302 Signed URL</span>
                </div>
                <div className="surface-recessed rounded-xl p-3 flex items-center justify-between">
                  <span className="font-mono text-[var(--text-secondary)]">GET /s/[token] (≥10m)</span>
                  <span className="font-mono font-semibold" style={{ color: "var(--accent-members)" }}>410 Gone</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-[var(--border-subtle)]">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">How CampusDrive works</h2>
            <p className="text-sm text-[var(--text-secondary)] mt-2">
              From workspace provisioning to audited collaboration in four steps.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { step: "01", title: "Create a workspace", desc: "Register and provision an isolated campus tenant. The creator becomes the workspace owner." },
              { step: "02", title: "Invite members", desc: "Issue SHA-256 hashed invitation links for faculty, coordinators, or club members." },
              { step: "03", title: "Upload & organise", desc: "Upload PDF, PNG, JPG, or DOCX files into nested folders with automatic versioning." },
              { step: "04", title: "Share & collaborate", desc: "Preview files in-browser, restore older versions, and issue 10-minute expiring share links." },
            ].map((item) => (
              <div key={item.step} className="glass-card rounded-2xl p-5 space-y-2.5">
                <span className="text-xs font-mono font-bold" style={{ color: "var(--accent-primary)" }}>
                  {item.step}
                </span>
                <h3 className="text-sm font-bold">{item.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Security & Trust */}
        <section id="security" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-[var(--border-subtle)]">
          <div className="glass-elevated rounded-3xl p-6 sm:p-10 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                style={{ backgroundColor: "var(--accent-security-tint)", color: "var(--accent-security)" }}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Zero-Trust Multi-Tenancy
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Isolated at API, database, and object storage
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                CampusDrive never trusts client-supplied tenant IDs. Every query derives tenant membership from the authenticated server session and enforces Row Level Security.
              </p>
            </div>

            <div className="lg:col-span-7 grid sm:grid-cols-2 gap-3.5">
              {[
                { title: "Row Level Security (RLS)", desc: "Enabled across all 10 PostgreSQL tables with SECURITY DEFINER helpers." },
                { title: "Private Storage Bucket", desc: "Files reside in campusdrive-vault with short-lived signed URLs." },
                { title: "Deep File Validation", desc: "Checks extension, MIME pairing, and binary magic bytes (incl. DOCX ZIP entries)." },
                { title: "Tenant Audit Trail", desc: "Records upload, download, share, restore, and delete events with actor and timestamp." },
              ].map((sec) => (
                <div key={sec.title} className="surface-recessed rounded-2xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "var(--accent-security)" }} />
                    {sec.title}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">{sec.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="glass-card rounded-3xl p-8 sm:p-10 text-center space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Launch your isolated campus vault
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-xl mx-auto">
              Stateless, zero-cost deployment on Vercel and Supabase with full multi-tenant isolation.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white transition-all shadow-sm"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                Create Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-6 py-3 text-sm font-semibold text-[var(--text-main)] hover:bg-[var(--bg-recessed)] transition-all"
              >
                Sign in
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid sm:grid-cols-3 gap-6 text-xs text-[var(--text-muted)]">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4" style={{ color: "var(--accent-primary)" }} />
              <span className="font-semibold text-[var(--text-main)]">CampusDrive</span>
            </div>
            <p>Multi-Tenant SaaS Cloud File Vault · Problem 3 (25VA302)</p>
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold text-[var(--text-main)]">Platform</p>
            <div className="flex flex-col gap-1">
              <a href="#features" className="hover:text-[var(--text-main)]">Features</a>
              <a href="#how-it-works" className="hover:text-[var(--text-main)]">Workflow</a>
              <a href="#security" className="hover:text-[var(--text-main)]">Security</a>
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold text-[var(--text-main)]">Access &amp; Status</p>
            <div className="flex flex-col gap-1">
              <Link href="/login" className="hover:text-[var(--text-main)]">Sign in</Link>
              <Link href="/register" className="hover:text-[var(--text-main)]">Create Workspace</Link>
              <Link href="/health" className="hover:text-[var(--text-main)] font-mono">/health</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
