"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FolderOpen,
  Files,
  Users,
  Activity,
  Settings,
  ShieldAlert,
  Layers,
  Search,
  LogOut,
  Menu,
  X,
  Building2,
  Command,
  ArrowRight,
  HardDrive,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatBytes } from "@/lib/utils";
import type { TenantContext, VaultFile } from "@/types/database";
import { FileTypeBadge } from "@/components/vault/file-icon";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { useTheme } from "@/components/theme-provider";

interface AppShellProps {
  children: React.ReactNode;
  storageUsed?: number;
  storageLimit?: number;
}

type SessionPayload = TenantContext & {
  storageUsed?: number | null;
  storageLimit?: number | null;
};

let cachedSessionCtx: SessionPayload | null = null;

export function AppShell({ children, storageUsed, storageLimit }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { syncFromServer } = useTheme();

  const [ctx, setCtx] = useState<SessionPayload | null>(cachedSessionCtx);
  const [sessionError, setSessionError] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [cmdFiles, setCmdFiles] = useState<VaultFile[]>([]);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((res) => {
        if (res.status === 401) {
          cachedSessionCtx = null;
          router.replace("/login");
          return null;
        }
        if (!res.ok) throw new Error("Session fetch failed");
        return res.json();
      })
      .then((data: SessionPayload | null) => {
        if (!data) return;
        cachedSessionCtx = data;
        if (!data.tenant && pathname !== "/admin") {
          router.replace("/onboarding");
          return;
        }
        setCtx(data);
        if (data.profile?.theme_preference) {
          syncFromServer(data.profile.theme_preference);
        }
      })
      .catch(() => {
        setSessionError(true);
      });
  }, [pathname, router, syncFromServer]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setCmdOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!cmdOpen) return;
    const timer = setTimeout(() => {
      fetch(`/api/files?search=${encodeURIComponent(cmdQuery)}`)
        .then((r) => (r.ok ? r.json() : { files: [] }))
        .then((d) => setCmdFiles((d.files || []).slice(0, 6)))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [cmdOpen, cmdQuery]);

  async function handleSignOut() {
    cachedSessionCtx = null;
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const navItems = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard, accent: "var(--accent-dashboard)", tint: "var(--accent-dashboard-tint)" },
    { href: "/files", label: "My Files", icon: Files, accent: "var(--accent-files)", tint: "var(--accent-files-tint)" },
    { href: "/folders", label: "Folders", icon: FolderOpen, accent: "var(--accent-folders)", tint: "var(--accent-folders-tint)" },
    { href: "/members", label: "Members", icon: Users, accent: "var(--accent-members)", tint: "var(--accent-members-tint)" },
    { href: "/activity", label: "Activity", icon: Activity, accent: "var(--accent-activity)", tint: "var(--accent-activity-tint)" },
    { href: "/settings", label: "Settings", icon: Settings, accent: "var(--accent-settings)", tint: "var(--accent-settings-tint)" },
  ];

  if (ctx?.isPlatformAdmin) {
    navItems.push({
      href: "/admin",
      label: "Platform Admin",
      icon: ShieldAlert,
      accent: "var(--accent-security)",
      tint: "var(--accent-security-tint)",
    });
  }

  const resolvedUsed = storageUsed ?? ctx?.storageUsed ?? null;
  const resolvedLimit = storageLimit ?? ctx?.storageLimit ?? ctx?.tenant?.storage_limit ?? null;
  const storageReady = resolvedUsed !== null && resolvedLimit !== null && resolvedLimit > 0;
  const usedPct = storageReady
    ? Math.min(100, Math.round((resolvedUsed / resolvedLimit) * 100))
    : 0;

  const sidebarContent = (
    <div className="flex flex-col h-full glass-sidebar border-r w-64">
      {/* Brand */}
      <div className="px-4 h-16 flex items-center justify-between border-b border-[var(--border-subtle)]">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div
            className="h-8 w-8 rounded-xl flex items-center justify-center border border-[var(--border-strong)]"
            style={{ backgroundColor: "var(--accent-primary-tint)", color: "var(--accent-primary)" }}
          >
            <Layers className="h-4 w-4" />
          </div>
          <span className="font-bold text-base tracking-tight text-[var(--text-main)]">
            CampusDrive
          </span>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)]"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tenant Badge */}
      {ctx?.tenant && (
        <div className="px-3 pt-4 pb-2">
          <div className="surface-recessed rounded-xl px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <div
                className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: "var(--accent-dashboard-tint)", color: "var(--accent-dashboard)" }}
              >
                <Building2 className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--text-main)] truncate">
                  {ctx.tenant.name}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] truncate capitalize">
                  {ctx.membership?.role} · {ctx.tenant.organization_type}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              style={
                active
                  ? {
                      backgroundColor: item.tint,
                      color: "var(--text-main)",
                      borderColor: "var(--border-strong)",
                    }
                  : undefined
              }
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all border ${
                active
                  ? "shadow-xs"
                  : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-[var(--bg-hover,var(--bg-recessed))]"
              }`}
            >
              <item.icon
                className="h-4 w-4 shrink-0"
                style={{ color: active ? item.accent : "var(--text-muted)" }}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Storage Widget */}
      <div className="px-3 pb-3">
        <div className="surface-recessed rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--text-main)] flex items-center gap-1.5">
              <HardDrive className="h-3.5 w-3.5" style={{ color: "var(--accent-storage)" }} />
              Vault Storage
            </span>
            <span className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
              {storageReady ? `${usedPct}%` : sessionError ? "—" : "..."}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${storageReady ? usedPct : 0}%`,
                backgroundColor: usedPct > 85 ? "var(--accent-members)" : "var(--accent-storage)",
              }}
            />
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            {storageReady
              ? `${formatBytes(resolvedUsed)} of ${formatBytes(resolvedLimit)} used`
              : sessionError
              ? "Unable to load storage metrics"
              : "Loading storage metrics..."}
          </p>
        </div>
      </div>

      {/* User Footer */}
      <div className="p-3 border-t border-[var(--border-subtle)]">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--text-main)] truncate">
              {ctx?.profile.full_name || "Loading..."}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              {ctx?.email || ""}
            </p>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-members)] hover:bg-[var(--accent-members-tint)] transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex atmospheric-canvas">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 glass-nav border-b px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-xl">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-recessed)] shrink-0"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              onClick={() => setCmdOpen(true)}
              className="w-full min-w-0 flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-recessed)] hover:border-[var(--border-strong)] px-3 sm:px-3.5 py-2 text-xs text-[var(--text-secondary)] transition-all"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Search className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                <span className="sm:hidden truncate">Search...</span>
                <span className="hidden sm:inline truncate">Search files, folders, or jump anywhere...</span>
              </span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--text-muted)]">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:block">
              <ThemeSwitcher compact />
            </div>
            <Link
              href="/files"
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-all shadow-xs"
              style={{ backgroundColor: "var(--accent-primary)" }}
            >
              <span className="hidden sm:inline">Open Vault</span>
              <span className="sm:hidden">Vault</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto min-w-0 overflow-x-hidden">
          {children}
        </main>
      </div>

      {/* Command Palette Modal (Cmd+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start justify-center pt-20 px-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="glass-elevated rounded-2xl w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-subtle)]">
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                autoFocus
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Type a file name or destination..."
                className="flex-1 bg-transparent text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <button
                onClick={() => setCmdOpen(false)}
                className="text-[11px] font-mono text-[var(--text-muted)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5"
              >
                ESC
              </button>
            </div>

            <div className="p-2 max-h-80 overflow-y-auto space-y-3">
              <div>
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Quick Navigation
                </p>
                <div className="space-y-0.5">
                  {navItems.map((item) => (
                    <button
                      key={item.href}
                      onClick={() => {
                        setCmdOpen(false);
                        router.push(item.href);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-recessed)] hover:text-[var(--text-main)] transition-colors"
                    >
                      <item.icon className="h-3.5 w-3.5" style={{ color: item.accent }} />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {cmdFiles.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Matching Files in Vault
                  </p>
                  <div className="space-y-0.5">
                    {cmdFiles.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => {
                          setCmdOpen(false);
                          router.push(`/files?search=${encodeURIComponent(f.original_name)}`);
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs hover:bg-[var(--bg-recessed)] transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileTypeBadge fileType={f.file_type} fileName={f.original_name} size="sm" />
                          <span className="font-medium text-[var(--text-main)] truncate">{f.original_name}</span>
                        </div>
                        <span className="text-[11px] text-[var(--text-muted)] shrink-0 ml-2 tabular-nums">
                          {formatBytes(f.file_size)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
