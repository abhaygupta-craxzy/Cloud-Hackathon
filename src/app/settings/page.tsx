"use client";

import { useEffect, useState } from "react";
import { Building2, Loader2, Save, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { formatBytes } from "@/lib/utils";
import type { TenantContext } from "@/types/database";
import { useToast } from "@/components/ui/toast";

export default function SettingsPage() {
  const { toast } = useToast();
  const [ctx, setCtx] = useState<TenantContext | null>(null);
  const [name, setName] = useState("");
  const [orgType, setOrgType] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: TenantContext | null) => {
        if (data?.tenant) {
          setCtx(data);
          setName(data.tenant.name);
          setOrgType(data.tenant.organization_type);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const isAdmin = ctx?.membership?.role === "tenant_admin";

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, organization_type: orgType }),
    });
    const payload = await res.json();
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Save failed", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "Organization settings updated", type: "success" });
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Organization Settings
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Workspace configuration, tenant metadata, and isolation details.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-48 bg-white rounded-2xl border border-slate-200">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          </div>
        ) : !ctx?.tenant ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            No active organization found.
          </div>
        ) : (
          <div className="space-y-5">
            <form
              onSubmit={handleSave}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Building2 className="h-4 w-4 text-indigo-600" />
                General Workspace Profile
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Organization Name
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm disabled:bg-slate-50 disabled:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Organization Type
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm disabled:bg-slate-50 disabled:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {isAdmin && (
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save Changes
                </button>
              )}
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 text-xs">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Tenant Isolation Metadata
              </div>
              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <p className="text-slate-500">Tenant ID</p>
                  <p className="font-mono text-slate-900 mt-0.5 break-all">{ctx.tenant.id}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <p className="text-slate-500">Storage Quota</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {formatBytes(ctx.tenant.storage_limit)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

