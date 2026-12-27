"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Layers, Lock, Loader2, ArrowRight, AlertCircle, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/toast";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const errorDesc = searchParams.get("error_description") || searchParams.get("error");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [checking, setChecking] = useState(!errorDesc);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(errorDesc);

  useEffect(() => {
    if (errorDesc) return;
    const supabase = createClient();
    let active = true;

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session) {
        setError(null);
        setReady(true);
        setChecking(false);
      }
    });

    async function resolveRecovery() {
      // 1. PKCE ?code=...
      const code = searchParams.get("code");
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (!active) return;
        if (exchangeError) {
          setError("This password reset link is invalid or has expired.");
        } else {
          setReady(true);
        }
        setChecking(false);
        return;
      }

      // 2. OTP ?token_hash=...&type=recovery
      const tokenHash = searchParams.get("token_hash");
      const type = searchParams.get("type");
      if (tokenHash && type === "recovery") {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: "recovery",
        });
        if (!active) return;
        if (verifyError) {
          setError("This password reset link is invalid or has expired.");
        } else {
          setReady(true);
        }
        setChecking(false);
        return;
      }

      // 3. Implicit hash fragment #access_token=...&refresh_token=...
      if (typeof window !== "undefined" && window.location.hash) {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const hashError = hashParams.get("error_description") || hashParams.get("error");
        if (hashError) {
          if (!active) return;
          setError(hashError);
          setChecking(false);
          return;
        }
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        if (accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (!active) return;
          if (sessionError) {
            setError("This password reset link is invalid or has expired.");
          } else {
            setReady(true);
          }
          setChecking(false);
          return;
        }
      }

      // 4. Existing session fallback
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (data.session) {
        setReady(true);
      } else {
        setError("Your password reset link is missing or has expired. Please request a new one.");
      }
      setChecking(false);
    }

    resolveRecovery().catch(() => {
      if (!active) return;
      setError("Unable to verify recovery link.");
      setChecking(false);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [errorDesc, searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    setDone(true);
    setSaving(false);
    toast({
      title: "Password updated",
      description: "You can now sign in with your new password.",
      type: "success",
    });
    setTimeout(() => {
      router.push("/dashboard");
      router.refresh();
    }, 1200);
  }

  return (
    <div className="min-h-screen atmospheric-canvas flex flex-col justify-center py-12 px-4 sm:px-6 relative">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <ThemeSwitcher compact />
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/" className="flex items-center justify-center gap-2.5 mb-6">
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
        </Link>

        <div className="glass-elevated rounded-2xl p-7 sm:p-8">
          <div className="mb-6">
            <h1 className="text-xl font-bold text-[var(--text-main)]">Set a new password</h1>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Choose a strong password for your CampusDrive account.
            </p>
          </div>

          {checking ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--accent-primary)" }} />
            </div>
          ) : done ? (
            <div
              className="rounded-xl border p-4 flex items-center gap-2.5 text-xs font-medium"
              style={{
                backgroundColor: "var(--accent-security-tint)",
                borderColor: "var(--border-strong)",
              }}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "var(--accent-security)" }} />
              Password updated. Redirecting to your workspace...
            </div>
          ) : !ready ? (
            <div className="space-y-4">
              <div
                className="rounded-xl border p-4 flex items-start gap-2.5 text-xs font-medium"
                style={{
                  backgroundColor: "var(--accent-members-tint)",
                  borderColor: "var(--border-strong)",
                  color: "var(--accent-members)",
                }}
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error || "Invalid or expired recovery link."}</span>
              </div>
              <Link
                href="/login"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] px-4 py-2.5 text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--bg-recessed)]"
              >
                Return to Sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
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

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-token w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-token w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 transition-all shadow-sm"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    Update Password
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

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen atmospheric-canvas" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
