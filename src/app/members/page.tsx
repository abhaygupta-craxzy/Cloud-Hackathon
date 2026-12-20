"use client";

import { useCallback, useEffect, useState } from "react";
import { UserPlus, Trash2, Copy, Check, Shield, User, Loader2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { formatRelativeTime } from "@/lib/utils";
import type { Invitation, MembershipRole, TenantContext } from "@/types/database";
import { useToast } from "@/components/ui/toast";

interface MemberRow {
  id: string;
  user_id: string;
  role: MembershipRole;
  status: string;
  created_at: string;
  profiles: {
    id: string;
    full_name: string;
    email: string;
  } | null;
}

export default function MembersPage() {
  const { toast } = useToast();
  const [ctx, setCtx] = useState<TenantContext | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MembershipRole>("tenant_member");
  const [inviting, setInviting] = useState(false);
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadAll = useCallback(async () => {
    const [sessionRes, membersRes] = await Promise.all([
      fetch("/api/auth/session"),
      fetch("/api/members"),
    ]);
    if (sessionRes.ok) setCtx(await sessionRes.json());
    if (membersRes.ok) {
      const data = await membersRes.json();
      setMembers(data.members ?? []);
      setInvitations(data.invitations ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void (async () => {
      await loadAll();
    })();
  }, [loadAll]);

  const isAdmin = ctx?.membership?.role === "tenant_admin";

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    setLastInviteUrl(null);
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const payload = await res.json();
    setInviting(false);
    if (!res.ok) {
      toast({ title: "Invite failed", description: payload.error, type: "error" });
      return;
    }
    setEmail("");
    setLastInviteUrl(payload.inviteUrl);
    toast({ title: "Invitation created", description: "Share the invite link with your member.", type: "success" });
    loadAll();
  }

  async function handleRoleChange(memberId: string, newRole: MembershipRole) {
    const res = await fetch(`/api/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    const payload = await res.json();
    if (!res.ok) {
      toast({ title: "Update failed", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "Role updated", type: "success" });
    loadAll();
  }

  async function handleRemove(member: MemberRow) {
    if (!confirm(`Remove ${member.profiles?.full_name || "this member"} from your organization?`)) return;
    const res = await fetch(`/api/members/${member.id}`, { method: "DELETE" });
    const payload = await res.json();
    if (!res.ok) {
      toast({ title: "Removal failed", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "Member removed", type: "info" });
    loadAll();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Members</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage campus workspace members and role-based access permissions.
          </p>
        </div>

        {/* Invite Form (Tenant Admin Only) */}
        {isAdmin && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Invite a Team Member</h2>
            <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="faculty.member@abes.ac.in"
                className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as MembershipRole)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
              >
                <option value="tenant_member">Tenant Member</option>
                <option value="tenant_admin">Tenant Administrator</option>
              </select>
              <button
                type="submit"
                disabled={inviting}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {inviting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
                Send Invite
              </button>
            </form>

            {lastInviteUrl && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-900">Invitation link ready</p>
                  <p className="text-[11px] font-mono text-emerald-700 truncate">{lastInviteUrl}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(lastInviteUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-white border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800 shrink-0"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Active Members Table */}
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">Active Members ({members.length})</h2>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-36">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-5">Member</th>
                    <th className="py-3 px-5">Role</th>
                    <th className="py-3 px-5">Joined</th>
                    {isAdmin && <th className="py-3 px-5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {members.map((m) => {
                    const isSelf = m.user_id === ctx?.userId;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/60">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs">
                              {(m.profiles?.full_name || "U")[0].toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900">
                                {m.profiles?.full_name || "User"}{" "}
                                {isSelf && <span className="text-[10px] text-indigo-600">(You)</span>}
                              </p>
                              <p className="text-[11px] text-slate-500">{m.profiles?.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-5">
                          {isAdmin && !isSelf ? (
                            <select
                              value={m.role}
                              onChange={(e) => handleRoleChange(m.id, e.target.value as MembershipRole)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                            >
                              <option value="tenant_member">Tenant Member</option>
                              <option value="tenant_admin">Tenant Admin</option>
                            </select>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                              {m.role === "tenant_admin" ? (
                                <Shield className="h-3 w-3 text-indigo-600" />
                              ) : (
                                <User className="h-3 w-3 text-slate-500" />
                              )}
                              {m.role === "tenant_admin" ? "Tenant Admin" : "Tenant Member"}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-slate-500">
                          {formatRelativeTime(m.created_at)}
                        </td>
                        {isAdmin && (
                          <td className="py-3.5 px-5 text-right">
                            {!isSelf && (
                              <button
                                onClick={() => handleRemove(m)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Remove member"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pending Invitations */}
        {isAdmin && invitations.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">Pending Invitations ({invitations.length})</h2>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {invitations.map((inv) => (
                <div key={inv.id} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{inv.email}</p>
                    <p className="text-[11px] text-slate-500 capitalize">
                      Role: {inv.role.replace("_", " ")} · Expires{" "}
                      {new Date(inv.expires_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                    Pending
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
