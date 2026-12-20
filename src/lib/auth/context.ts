import { createClient, createAdminClient } from "@/lib/supabase/server";
import type { Membership, Profile, Tenant, TenantContext } from "@/types/database";

function isEmailInPlatformAdminList(email: string): boolean {
  const raw = process.env.PLATFORM_ADMIN_EMAILS || "";
  const list = raw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

/**
 * Resolves the authenticated user and their authorized tenant membership from
 * server-side session cookies. Never trusts any tenant_id from client input.
 */
export async function getTenantContext(): Promise<TenantContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email) {
    return null;
  }

  const admin = createAdminClient();

  let { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  // Ensure profile row exists if user was created via Auth
  if (!profile) {
    const fullName =
      (user.user_metadata?.full_name as string | undefined)?.trim() ||
      user.email.split("@")[0];
    const shouldBePlatformAdmin = isEmailInPlatformAdminList(user.email);

    const { data: inserted } = await admin
      .from("profiles")
      .insert({
        id: user.id,
        full_name: fullName,
        email: user.email,
        is_platform_admin: shouldBePlatformAdmin,
      })
      .select("*")
      .single<Profile>();

    profile = inserted ?? {
      id: user.id,
      full_name: fullName,
      email: user.email,
      is_platform_admin: shouldBePlatformAdmin,
      created_at: new Date().toISOString(),
    };
  }

  const isPlatformAdmin =
    Boolean(profile.is_platform_admin) || isEmailInPlatformAdminList(user.email);

  const { data: membershipRow } = await admin
    .from("memberships")
    .select("*, tenants(*)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<Membership & { tenants: Tenant | null }>();

  const tenant = membershipRow?.tenants ?? null;
  const membership: Membership | null = membershipRow
    ? {
        id: membershipRow.id,
        tenant_id: membershipRow.tenant_id,
        user_id: membershipRow.user_id,
        role: membershipRow.role,
        status: membershipRow.status,
        created_at: membershipRow.created_at,
      }
    : null;

  return {
    userId: user.id,
    email: user.email,
    profile,
    tenant,
    membership,
    isPlatformAdmin,
  };
}

