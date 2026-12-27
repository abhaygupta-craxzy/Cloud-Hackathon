import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; shareId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.tenant || !ctx.membership) {
    return NextResponse.json({ error: "No active organization" }, { status: 403 });
  }
  if (ctx.tenant.status !== "active") {
    return NextResponse.json({ error: "Workspace suspended" }, { status: 403 });
  }

  const { id, shareId } = await context.params;
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(shareId).success) {
    return NextResponse.json({ error: "Invalid file or share ID" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: share } = await admin
    .from("share_links")
    .select("id, file_id, created_by, revoked_at")
    .eq("id", shareId)
    .eq("file_id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!share) {
    return NextResponse.json({ error: "Share link not found" }, { status: 404 });
  }

  const isOwner = ctx.membership.role === "owner";
  if (!isOwner && share.created_by !== ctx.userId) {
    return NextResponse.json(
      { error: "Only workspace owners or the link creator can revoke this share link." },
      { status: 403 }
    );
  }

  if (share.revoked_at) {
    return NextResponse.json({ revoked: true, shareId });
  }

  const { error } = await admin
    .from("share_links")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", shareId)
    .eq("tenant_id", ctx.tenant.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "file_share_revoked",
    resourceType: "file",
    resourceId: id,
    metadata: { shareId },
  });

  return NextResponse.json({ revoked: true, shareId });
}
