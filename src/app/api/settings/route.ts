import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  organization_type: z.string().trim().min(2).max(40),
});

export async function PATCH(request: Request) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.tenant || !ctx.membership) {
    return NextResponse.json({ error: "No active organization" }, { status: 403 });
  }
  if (ctx.tenant.status !== "active") {
    return NextResponse.json({ error: "Workspace suspended" }, { status: 403 });
  }
  if (ctx.membership.role !== "tenant_admin") {
    return NextResponse.json(
      { error: "Only tenant administrators can update organization settings." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: tenant, error } = await admin
    .from("tenants")
    .update({
      name: parsed.data.name,
      organization_type: parsed.data.organization_type,
    })
    .eq("id", ctx.tenant.id)
    .select("*")
    .single();

  if (error || !tenant) {
    return NextResponse.json({ error: error?.message || "Update failed" }, { status: 500 });
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "tenant_settings_updated",
    resourceType: "tenant",
    resourceId: ctx.tenant.id,
    metadata: parsed.data,
  });

  return NextResponse.json({ tenant });
}

