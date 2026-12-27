"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Layers, ArrowRight, Loader2, ShieldCheck, Ticket } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";

const ORG_TYPES = [
  "Engineering College",
  "University",
  "Academic Department",
  "Research Lab",
  "Student Organization",
];

export default function OnboardingPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [mode, setMode] = useState<"create" | "invite">("create");
  const [organizationName, setOrganizationName] = useState("");
  const [organizationType, setOrganizationType] = useState("Engineering College");
  const [administratorName, setAdministratorName] = useState("");
  const [inviteToken, setInviteToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) {
          router.replace("/login");
          return;
        }
        if (data.tenant) {
          router.replace("/dashboard");
          return;
        }
        if (data.profile?.full_name) {
          setAdministratorName(data.profile.full_name);
        }
        setChecking(false);
      })
      .catch(() => setChecking(false));
  }, [router]);

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName,
          organizationType,
          administratorName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create workspace");
        setLoading(false);
        return;
      }
      toast({
        title: "Workspace provisioned",
        description: `${organizationName} is ready with isolated storage.`,
        type: "success",
      });
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while creating workspace");
      setLoading(false);
    }
  }

  async function handleAcceptInvite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: inviteToken.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not accept invitation");
        setLoading(false);
        return;
      }
      toast({ title: "Joined organization!", type: "success" });
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while accepting invitation");
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <div className="min-h-screen atmospheric-canvas flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--accent-primary)" }} />
      </div>
    );
  }

  return (
    <div className="min-h-screen atmospheric-canvas flex flex-col justify-center py-12 px-4 sm:px-6 relative">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <ThemeSwitcher compact />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="flex items-center justify-center gap-2.5 mb-6">
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center border border-[var(--border-strong)]"
            style={{
              backgroundColor: "var(--accent-primary-tint)",
              color: "var(--accent-primary)",
            }}
          >
            <Layers className="h-5 w-5" />
          </div>
          <span className="text-xl font-bold tracking-tight text-[var(--text-main)]">
            CampusDrive
          </span>
        </div>

        <div className="glass-elevated rounded-2xl p-7 sm:p-8 space-y-6">
          {/* Progress & Mode Switcher */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <span>Step 2 of 2 · Workspace Setup</span>
              <span style={{ color: "var(--accent-security)" }}>15 MB Isolated Vault</span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--border-subtle)] overflow-hidden">
              <div
                className="h-full w-full rounded-full"
                style={{ backgroundColor: "var(--accent-primary)" }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--bg-recessed)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => {
                setMode("create");
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                mode === "create"
                  ? "bg-[var(--bg-elevated)] text-[var(--text-main)] shadow-xs border border-[var(--border-strong)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Create Workspace
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("invite");
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                mode === "invite"
                  ? "bg-[var(--bg-elevated)] text-[var(--text-main)] shadow-xs border border-[var(--border-strong)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Ticket className="h-3.5 w-3.5" />
              Join with Invite
            </button>
          </div>

          {error && (
            <div
              className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: "var(--accent-members-tint)",
                borderColor: "var(--border-strong)",
                color: "var(--accent-members)",
              }}
            >
              {error}
            </div>
          )}

          {mode === "create" ? (
            <form onSubmit={handleCreateOrg} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Organization / Club / Department Name
                </label>
                <input
                  type="text"
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  placeholder="ABES CSE Department"
                  className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Organization Type
                </label>
                <select
                  value={organizationType}
                  onChange={(e) => setOrganizationType(e.target.value)}
                  className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm"
                >
                  {ORG_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Your Name (Workspace Owner)
                </label>
                <input
                  type="text"
                  required
                  value={administratorName}
                  onChange={(e) => setAdministratorName(e.target.value)}
                  placeholder="Abhay Gupta"
                  className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div
                className="rounded-xl border p-3 flex items-center gap-2 text-xs text-[var(--text-secondary)]"
                style={{
                  backgroundColor: "var(--accent-security-tint)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: "var(--accent-security)" }} />
                <span>You will be assigned as workspace owner with 15 MB isolated quota.</span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 transition-all shadow-sm"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Provisioning...
                  </>
                ) : (
                  <>
                    Create Isolated Workspace
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAcceptInvite} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Invitation Token
                </label>
                <input
                  type="text"
                  required
                  value={inviteToken}
                  onChange={(e) => setInviteToken(e.target.value)}
                  placeholder="Paste the invitation token shared by your workspace owner"
                  className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm font-mono placeholder:font-sans"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 transition-all shadow-sm"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Joining...
                  </>
                ) : (
                  <>
                    Accept &amp; Join Workspace
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
