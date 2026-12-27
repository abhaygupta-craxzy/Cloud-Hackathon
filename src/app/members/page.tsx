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
  const [role, setRole] = useState<MembershipRole>("member");
  const [inviting, setInviting] = useState(false);
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [removingMember, setRemovingMember] = useState<MemberRow | null>(null);
  const [removing, setRemoving] = useState(false);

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

  const isOwner = ctx?.membership?.role === "owner";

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
    toast({
      title: "Invitation created",
      description: "Share the invite link with your member.",
      type: "success",
    });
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

  async function handleConfirmRemove() {
    if (!removingMember) return;
    setRemoving(true);
    const res = await fetch(`/api/members/${removingMember.id}`, { method: "DELETE" });
    const payload = await res.json();
    setRemoving(false);
    if (!res.ok) {
      toast({ title: "Removal failed", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "Member removed", type: "info" });
    setRemovingMember(null);
    loadAll();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">Members</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Manage campus workspace members and role-based access permissions.
          </p>
        </div>

        {/* Invite Form (Workspace Owner Only) */}
        {isOwner && (
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-[var(--text-main)]">Invite a Team Member</h2>
            <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="faculty.member@abes.ac.in"
                className="input-token flex-1 rounded-xl px-3.5 py-2 text-xs"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as MembershipRole)}
                className="input-token rounded-xl px-3.5 py-2 text-xs font-medium"
              >
                <option value="member">Member</option>
                <option value="owner">Owner</option>
              </select>
              <button
                type="submit"
                disabled={inviting}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 transition-all"
                style={{ backgroundColor: "var(--accent-members)" }}
              >
                {inviting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UserPlus className="h-3.5 w-3.5" />
                )}
                Send Invite
              </button>
            </form>

            {lastInviteUrl && (
              <div
                className="rounded-xl border p-3 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: "var(--accent-security-tint)",
                  borderColor: "var(--border-strong)",
                }}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-main)]">
                    Invitation link ready
                  </p>
                  <p className="text-[11px] font-mono text-[var(--text-secondary)] truncate">
                    {lastInviteUrl}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(lastInviteUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] shrink-0"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" style={{ color: "var(--accent-security)" }} />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Active Members Table */}
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-subtle)]">
            <h2 className="text-sm font-bold text-[var(--text-main)]">
              Active Members ({members.length})
            </h2>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-36">
              <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--accent-members)" }} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-recessed)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-3 px-5">Member</th>
                    <th className="py-3 px-5">Role</th>
                    <th className="py-3 px-5">Joined</th>
                    {isOwner && <th className="py-3 px-5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                  {members.map((m) => {
                    const isSelf = m.user_id === ctx?.userId;
                    return (
                      <tr key={m.id} className="hover:bg-[var(--bg-recessed)] transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div
                              className="h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0"
                              style={{
                                backgroundColor: "var(--accent-members-tint)",
                                color: "var(--accent-members)",
                              }}
                            >
                              {(m.profiles?.full_name || "U")[0].toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-[var(--text-main)]">
                                {m.profiles?.full_name || "User"}{" "}
                                {isSelf && (
                                  <span
                                    className="text-[10px]"
                                    style={{ color: "var(--accent-members)" }}
                                  >
                                    (You)
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {m.profiles?.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-5">
                          {isOwner && !isSelf ? (
                            <select
                              value={m.role}
                              onChange={(e) =>
                                handleRoleChange(m.id, e.target.value as MembershipRole)
                              }
                              className="input-token rounded-lg px-2.5 py-1 text-xs font-medium"
                            >
                              <option value="member">Member</option>
                              <option value="owner">Owner</option>
                            </select>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold"
                              style={
                                m.role === "owner"
                                  ? {
                                      backgroundColor: "var(--accent-members-tint)",
                                      color: "var(--accent-members)",
                                    }
                                  : {
                                      backgroundColor: "var(--bg-recessed)",
                                      color: "var(--text-secondary)",
                                    }
                              }
                            >
                              {m.role === "owner" ? (
                                <Shield className="h-3 w-3" />
                              ) : (
                                <User className="h-3 w-3" />
                              )}
                              {m.role === "owner" ? "Owner" : "Member"}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-[var(--text-muted)]">
                          {formatRelativeTime(m.created_at)}
                        </td>
                        {isOwner && (
                          <td className="py-3.5 px-5 text-right">
                            {!isSelf && (
                              <button
                                onClick={() => setRemovingMember(m)}
                                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-members)] hover:bg-[var(--accent-members-tint)]"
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
        {isOwner && invitations.length > 0 && (
          <div className="glass-card rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)]">
              <h2 className="text-sm font-bold text-[var(--text-main)]">
                Pending Invitations ({invitations.length})
              </h2>
            </div>
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {invitations.map((inv) => (
                <div key={inv.id} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-[var(--text-main)]">{inv.email}</p>
                    <p className="text-[11px] text-[var(--text-muted)] capitalize">
                      Role: {inv.role} · Expires {new Date(inv.expires_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: "var(--accent-folders-tint)",
                      color: "var(--accent-folders)",
                    }}
                  >
                    Pending
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Remove Member Confirmation Modal */}
      {removingMember && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-elevated rounded-2xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-[var(--text-main)]">Remove Member</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Remove{" "}
              <strong className="text-[var(--text-main)]">
                {removingMember.profiles?.full_name || "this member"}
              </strong>{" "}
              from your organization? They will immediately lose access to all workspace files.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRemovingMember(null)}
                className="rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemove}
                disabled={removing}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: "var(--accent-members)" }}
              >
                {removing ? "Removing..." : "Remove Member"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
