import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

const updateMemberSchema = z.object({
  role: z.enum(["tenant_admin", "tenant_member"]).optional(),
  status: z.enum(["active", "suspended"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.tenant || !ctx.membership) {
    return NextResponse.json({ error: "No active organization" }, { status: 403 });
  }
  if (ctx.membership.role !== "tenant_admin") {
    return NextResponse.json(
      { error: "Only tenant administrators can update member roles." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid member update" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: target } = await admin
    .from("memberships")
    .select("*")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!target) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  if (target.user_id === ctx.userId && parsed.data.role && parsed.data.role !== "tenant_admin") {
    return NextResponse.json(
      { error: "You cannot demote yourself from tenant administrator." },
      { status: 400 }
    );
  }

  const { data: updated, error } = await admin
    .from("memberships")
    .update(parsed.data)
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .select("id, tenant_id, user_id, role, status, created_at, profiles:user_id(id, full_name, email)")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message || "Update failed" }, { status: 500 });
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "member_updated",
    resourceType: "member",
    resourceId: target.user_id,
    metadata: parsed.data,
  });

  return NextResponse.json({ member: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.tenant || !ctx.membership) {
    return NextResponse.json({ error: "No active organization" }, { status: 403 });
  }
  if (ctx.membership.role !== "tenant_admin") {
    return NextResponse.json(
      { error: "Only tenant administrators can remove members." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const admin = createAdminClient();

  const { data: target } = await admin
    .from("memberships")
    .select("*")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!target) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  if (target.user_id === ctx.userId) {
    return NextResponse.json(
      { error: "You cannot remove your own administrator account." },
      { status: 400 }
    );
  }

  const { error } = await admin
    .from("memberships")
    .delete()
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "member_removed",
    resourceType: "member",
    resourceId: target.user_id,
  });

  return NextResponse.json({ deleted: true });
}

