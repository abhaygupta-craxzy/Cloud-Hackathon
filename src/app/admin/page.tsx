"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldAlert, Building2, Files, HardDrive, Users, Loader2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { formatBytes, formatRelativeTime } from "@/lib/utils";
import type { Tenant } from "@/types/database";
import { useToast } from "@/components/ui/toast";

interface EnrichedTenant extends Tenant {
  fileCount: number;
  storageUsed: number;
  memberCount: number;
}

interface PlatformStats {
  totalTenants: number;
  activeTenants: number;
  totalFiles: number;
  totalMembers: number;
  totalStorageUsed: number;
}

export default function PlatformAdminPage() {
  const { toast } = useToast();
  const [tenants, setTenants] = useState<EnrichedTenant[]>([]);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  const loadTenants = useCallback(async () => {
    const res = await fetch("/api/admin/tenants");
    if (res.status === 403 || res.status === 401) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    const data = await res.json();
    setTenants(data.tenants ?? []);
    setStats(data.platformStats ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void (async () => {
      await loadTenants();
    })();
  }, [loadTenants]);

  async function toggleStatus(t: EnrichedTenant) {
    const nextStatus = t.status === "active" ? "suspended" : "active";
    const res = await fetch("/api/admin/tenants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId: t.id, status: nextStatus }),
    });
    const payload = await res.json();
    if (!res.ok) {
      toast({ title: "Action failed", description: payload.error, type: "error" });
      return;
    }
    toast({
      title: `Tenant ${nextStatus}`,
      description: `${t.name} is now ${nextStatus}.`,
      type: "info",
    });
    loadTenants();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              Platform Administration
            </h1>
            <p className="text-sm text-slate-500">
              Global SaaS control plane for registered campus tenants and platform usage.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-48 bg-white rounded-2xl border border-slate-200">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          </div>
        ) : forbidden ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
            <p className="text-sm font-bold text-rose-900">Access Denied</p>
            <p className="text-xs text-rose-700 mt-1">
              This console is restricted to authorized Platform Administrators.
            </p>
          </div>
        ) : (
          <>
            {stats && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: "Total Tenants", value: stats.totalTenants, icon: Building2 },
                  { label: "Active Tenants", value: stats.activeTenants, icon: Users },
                  { label: "Platform Files", value: stats.totalFiles, icon: Files },
                  { label: "Total Storage", value: formatBytes(stats.totalStorageUsed), icon: HardDrive },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center gap-3"
                  >
                    <div className="h-9 w-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                      <s.icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">{s.label}</p>
                      <p className="text-lg font-bold text-slate-900">{s.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-5">Organization</th>
                      <th className="py-3 px-5">Members</th>
                      <th className="py-3 px-5">Files</th>
                      <th className="py-3 px-5">Storage</th>
                      <th className="py-3 px-5">Status</th>
                      <th className="py-3 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {tenants.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/60">
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-slate-900">{t.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {t.organization_type} · Created {formatRelativeTime(t.created_at)}
                          </p>
                        </td>
                        <td className="py-3.5 px-5 text-slate-700">{t.memberCount}</td>
                        <td className="py-3.5 px-5 text-slate-700">{t.fileCount}</td>
                        <td className="py-3.5 px-5 font-mono text-slate-700">
                          {formatBytes(t.storageUsed)}
                        </td>
                        <td className="py-3.5 px-5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              t.status === "active"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                            }`}
                          >
                            {t.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <button
                            onClick={() => toggleStatus(t)}
                            className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                              t.status === "active"
                                ? "border-rose-200 text-rose-700 hover:bg-rose-50"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            {t.status === "active" ? "Suspend" : "Activate"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
