import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { DEFAULT_TENANT_STORAGE_LIMIT, slugify } from "@/lib/utils";
import { logActivity } from "@/lib/activity";

const onboardingSchema = z.object({
  organizationName: z.string().trim().min(2, "Organization name must be at least 2 characters").max(80),
  organizationType: z.string().trim().min(2).max(40),
  administratorName: z.string().trim().min(2).max(80),
});

export async function POST(request: Request) {
  const ctx = await getTenantContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (ctx.tenant) {
    return NextResponse.json(
      { error: "You already belong to an organization workspace." },
      { status: 409 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid onboarding payload" },
      { status: 400 }
    );
  }

  const { organizationName, organizationType, administratorName } = parsed.data;
  const admin = createAdminClient();

  const baseSlug = slugify(organizationName) || "campus";
  const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

  // Update administrator profile name
  await admin
    .from("profiles")
    .update({ full_name: administratorName })
    .eq("id", ctx.userId);

  // Create isolated tenant workspace
  const { data: tenant, error: tenantError } = await admin
    .from("tenants")
    .insert({
      name: organizationName,
      slug: uniqueSlug,
      organization_type: organizationType,
      status: "active",
      storage_limit: DEFAULT_TENANT_STORAGE_LIMIT,
    })
    .select("*")
    .single();

  if (tenantError || !tenant) {
    return NextResponse.json(
      { error: tenantError?.message || "Failed to create organization" },
      { status: 500 }
    );
  }

  // Assign creator as tenant_admin server-side
  const { error: memberError } = await admin.from("memberships").insert({
    tenant_id: tenant.id,
    user_id: ctx.userId,
    role: "tenant_admin",
    status: "active",
  });

  if (memberError) {
    await admin.from("tenants").delete().eq("id", tenant.id);
    return NextResponse.json(
      { error: memberError.message || "Failed to assign tenant administrator" },
      { status: 500 }
    );
  }

  // Create default starter folders for the new workspace
  await admin.from("folders").insert([
    { tenant_id: tenant.id, name: "Academic Documents", created_by: ctx.userId },
    { tenant_id: tenant.id, name: "Department Assets", created_by: ctx.userId },
    { tenant_id: tenant.id, name: "Archives", created_by: ctx.userId },
  ]);

  await logActivity({
    tenantId: tenant.id,
    userId: ctx.userId,
    action: "tenant_created",
    resourceType: "tenant",
    resourceId: tenant.id,
    metadata: { organizationName, organizationType },
  });

  return NextResponse.json({ tenant }, { status: 201 });
}

