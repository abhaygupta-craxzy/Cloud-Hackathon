"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Layers,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Lock,
  Mail,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/toast";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/dashboard";
  const { toast } = useToast();

  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) {
        setError(authError.message);
        setLoading(false);
        return;
      }

      toast({ title: "Welcome back", description: "Signed in to CampusDrive.", type: "success" });
      router.push(redirectTo);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign in");
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const redirectUrl = `${window.location.origin}/reset-password`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: redirectUrl,
      });

      if (resetError) {
        setError(resetError.message);
        setLoading(false);
        return;
      }

      setResetSent(true);
      setLoading(false);
      toast({
        title: "Reset link sent",
        description: "Check your email inbox for the password recovery link.",
        type: "success",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reset link");
      setLoading(false);
    }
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
          {mode === "login" ? (
            <>
              <div className="mb-6">
                <h1 className="text-xl font-bold text-[var(--text-main)]">Sign in to your vault</h1>
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  Access your organization&apos;s isolated cloud workspace.
                </p>
              </div>

              {error && (
                <div
                  className="mb-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
                  style={{
                    backgroundColor: "var(--accent-members-tint)",
                    borderColor: "var(--border-strong)",
                    color: "var(--accent-members)",
                  }}
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Work or Campus Email
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@abes.ac.in"
                      className="input-token w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setError(null);
                        setResetSent(false);
                      }}
                      className="text-xs font-semibold hover:underline"
                      style={{ color: "var(--accent-primary)" }}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="input-token w-full rounded-xl pl-10 pr-10 py-2.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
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
                      Signing in...
                    </>
                  ) : (
                    <>
                      Sign in
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              <p className="mt-6 text-center text-xs text-[var(--text-secondary)]">
                New to CampusDrive?{" "}
                <Link
                  href="/register"
                  className="font-semibold hover:underline"
                  style={{ color: "var(--accent-primary)" }}
                >
                  Create an account
                </Link>
              </p>
            </>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="text-xl font-bold text-[var(--text-main)]">Reset your password</h1>
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  Enter your account email and we&apos;ll send a recovery link.
                </p>
              </div>

              {error && (
                <div
                  className="mb-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
                  style={{
                    backgroundColor: "var(--accent-members-tint)",
                    borderColor: "var(--border-strong)",
                    color: "var(--accent-members)",
                  }}
                >
                  {error}
                </div>
              )}

              {resetSent ? (
                <div
                  className="rounded-xl border p-4 space-y-2 text-xs"
                  style={{
                    backgroundColor: "var(--accent-security-tint)",
                    borderColor: "var(--border-strong)",
                    color: "var(--text-main)",
                  }}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4" style={{ color: "var(--accent-security)" }} />
                    Recovery email sent
                  </div>
                  <p className="text-[var(--text-secondary)]">
                    If an account exists for <strong>{email}</strong>, a password reset link has been sent.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      Account Email
                    </label>
                    <div className="relative">
                      <Mail className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@abes.ac.in"
                        className="input-token w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm"
                      />
                    </div>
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
                        Sending link...
                      </>
                    ) : (
                      <>
                        Send Reset Link
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className="mt-5 w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-main)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen atmospheric-canvas" />}>
      <LoginForm />
    </Suspense>
  );
}
