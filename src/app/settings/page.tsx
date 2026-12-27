"use client";

import { useEffect, useState } from "react";
import { Building2, Loader2, Lock, Palette, Save, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AppShell } from "@/components/layout/app-shell";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { useTheme } from "@/components/theme-provider";
import { formatBytes } from "@/lib/utils";
import type { TenantContext } from "@/types/database";
import { useToast } from "@/components/ui/toast";

export default function SettingsPage() {
  const { toast } = useToast();
  const { preference, resolvedTheme } = useTheme();
  const [ctx, setCtx] = useState<TenantContext | null>(null);
  const [name, setName] = useState("");
  const [orgType, setOrgType] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);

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

  const isOwner = ctx?.membership?.role === "owner";

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, organization_type: orgType }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        toast({ title: "Save failed", description: payload?.error || "Could not update settings", type: "error" });
        return;
      }
      toast({ title: "Organization settings updated", type: "success" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">
            Organization Settings
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Workspace configuration, appearance preferences, and tenant isolation metadata.
          </p>
        </div>

        {/* Appearance / Dual-Theme Selector */}
        <div className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-main)]">
            <Palette className="h-4 w-4" style={{ color: "var(--accent-settings)" }} />
            Appearance &amp; Theme
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Choose System to follow your device&apos;s OS preference automatically, or lock to Light (Premium Frosted White) or Dark (True Black Atmospheric Glassmorphism).
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <ThemeSwitcher />
            <span className="text-xs text-[var(--text-muted)]">
              Active:{" "}
              <strong className="text-[var(--text-main)] capitalize">{preference}</strong>
              {preference === "system" ? ` (resolved: ${resolvedTheme})` : ""}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="glass-card rounded-2xl flex items-center justify-center h-48">
            <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--accent-settings)" }} />
          </div>
        ) : !ctx?.tenant ? (
          <div className="glass-card rounded-2xl p-8 text-sm text-[var(--text-secondary)]">
            No active organization found.
          </div>
        ) : (
          <div className="space-y-5">
            <form onSubmit={handleSave} className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-main)]">
                <Building2 className="h-4 w-4" style={{ color: "var(--accent-settings)" }} />
                General Workspace Profile
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Organization Name
                </label>
                <input
                  type="text"
                  disabled={!isOwner}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Organization Type
                </label>
                <input
                  type="text"
                  disabled={!isOwner}
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value)}
                  className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm disabled:opacity-60"
                />
              </div>

              {isOwner && (
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 transition-all"
                  style={{ backgroundColor: "var(--accent-settings)" }}
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Changes
                </button>
              )}
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (newPassword.length < 6) {
                  toast({
                    title: "Password too short",
                    description: "Use at least 6 characters.",
                    type: "error",
                  });
                  return;
                }
                if (newPassword !== confirmPassword) {
                  toast({
                    title: "Passwords do not match",
                    description: "Re-enter the same password in both fields.",
                    type: "error",
                  });
                  return;
                }
                setUpdatingPassword(true);
                const supabase = createClient();
                const { error } = await supabase.auth.updateUser({ password: newPassword });
                setUpdatingPassword(false);
                if (error) {
                  toast({ title: "Password update failed", description: error.message, type: "error" });
                  return;
                }
                setNewPassword("");
                setConfirmPassword("");
                toast({
                  title: "Password updated",
                  description: "Your account password has been changed.",
                  type: "success",
                });
              }}
              className="glass-card rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-main)]">
                <Lock className="h-4 w-4" style={{ color: "var(--accent-primary)" }} />
                Change Password
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={updatingPassword}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 transition-all"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                {updatingPassword ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                Update Password
              </button>
            </form>

            <div className="glass-card rounded-2xl p-6 space-y-3 text-xs">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-main)]">
                <ShieldCheck className="h-4 w-4" style={{ color: "var(--accent-security)" }} />
                Tenant Isolation Metadata
              </div>
              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <div className="surface-recessed rounded-xl p-3">
                  <p className="text-[var(--text-muted)]">Tenant ID</p>
                  <p className="font-mono text-[var(--text-main)] mt-0.5 break-all">{ctx.tenant.id}</p>
                </div>
                <div className="surface-recessed rounded-xl p-3">
                  <p className="text-[var(--text-muted)]">Storage Quota</p>
                  <p className="font-semibold text-[var(--text-main)] mt-0.5 tabular-nums">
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
