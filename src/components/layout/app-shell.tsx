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

interface AppShellProps {
  children: React.ReactNode;
  storageUsed?: number;
  storageLimit?: number;
}

type SessionPayload = TenantContext & {
  storageUsed?: number | null;
  storageLimit?: number | null;
};

export function AppShell({ children, storageUsed, storageLimit }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [ctx, setCtx] = useState<SessionPayload | null>(null);
  const [sessionError, setSessionError] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [cmdFiles, setCmdFiles] = useState<VaultFile[]>([]);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((res) => {
        if (res.status === 401) {
          router.replace("/login");
          return null;
        }
        if (!res.ok) throw new Error("Session fetch failed");
        return res.json();
      })
      .then((data: SessionPayload | null) => {
        if (!data) return;
        if (!data.tenant && pathname !== "/admin") {
          router.replace("/onboarding");
          return;
        }
        setCtx(data);
      })
      .catch(() => {
        setSessionError(true);
      });
  }, [pathname, router]);

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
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
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const navItems = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/files", label: "My Files", icon: Files },
    { href: "/folders", label: "Folders", icon: FolderOpen },
    { href: "/members", label: "Members", icon: Users },
    { href: "/activity", label: "Activity", icon: Activity },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  if (ctx?.isPlatformAdmin) {
    navItems.push({ href: "/admin", label: "Platform Admin", icon: ShieldAlert });
  }

  const resolvedUsed = storageUsed ?? ctx?.storageUsed ?? null;
  const resolvedLimit = storageLimit ?? ctx?.storageLimit ?? ctx?.tenant?.storage_limit ?? null;
  const storageReady = resolvedUsed !== null && resolvedLimit !== null && resolvedLimit > 0;
  const usedPct = storageReady
    ? Math.min(100, Math.round((resolvedUsed / resolvedLimit) * 100))
    : 0;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      {/* Brand */}
      <div className="px-4 h-16 flex items-center justify-between border-b border-slate-100">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
            <Layers className="h-4 w-4" />
          </div>
          <span className="font-bold text-base tracking-tight text-slate-900">
            CampusDrive
          </span>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tenant Switcher / Badge */}
      {ctx?.tenant && (
        <div className="px-3 pt-4 pb-2">
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 px-3 py-2.5">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <Building2 className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {ctx.tenant.name}
                </p>
                <p className="text-[11px] text-slate-500 truncate capitalize">
                  {ctx.membership?.role.replace("_", " ")} · {ctx.tenant.organization_type}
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
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                active
                  ? "bg-indigo-600 text-white shadow-xs shadow-indigo-600/20"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
              }`}
            >
              <item.icon className={`h-4 w-4 ${active ? "text-white" : "text-slate-400"}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Storage Widget */}
      <div className="px-3 pb-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
              <HardDrive className="h-3.5 w-3.5 text-indigo-600" />
              Vault Storage
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              {storageReady ? `${usedPct}%` : sessionError ? "—" : "..."}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                usedPct > 85 ? "bg-rose-500" : "bg-indigo-600"
              }`}
              style={{ width: `${storageReady ? usedPct : 0}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            {storageReady
              ? `${formatBytes(resolvedUsed)} of ${formatBytes(resolvedLimit)} used`
              : sessionError
              ? "Unable to load storage metrics"
              : "Loading storage metrics..."}
          </p>
        </div>
      </div>

      {/* User Footer */}
      <div className="p-3 border-t border-slate-100">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {ctx?.profile.full_name || "Loading..."}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {ctx?.email || ""}
            </p>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FB]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              onClick={() => setCmdOpen(true)}
              className="w-full flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white px-3.5 py-2 text-xs text-slate-500 transition-all"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <span>Search files, folders, or jump anywhere...</span>
              </span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/files"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors shadow-xs"
            >
              Open Vault
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Command Palette Modal (Cmd+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-start justify-center pt-20 px-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Type a file name or destination..."
                className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                onClick={() => setCmdOpen(false)}
                className="text-[11px] font-mono text-slate-400 border border-slate-200 rounded px-1.5 py-0.5"
              >
                ESC
              </button>
            </div>

            <div className="p-2 max-h-80 overflow-y-auto space-y-3">
              <div>
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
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
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
                    >
                      <item.icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {cmdFiles.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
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
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs hover:bg-slate-100 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileTypeBadge fileType={f.file_type} fileName={f.original_name} size="sm" />
                          <span className="font-medium text-slate-800 truncate">{f.original_name}</span>
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0 ml-2">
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

