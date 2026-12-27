import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

const renameSchema = z.object({
  name: z.string().trim().min(1).max(120),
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
  if (ctx.tenant.status !== "active") {
    return NextResponse.json({ error: "Workspace suspended" }, { status: 403 });
  }

  if (ctx.tenant.status !== "active") {
    return NextResponse.json({ error: "Workspace suspended" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = renameSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid folder name" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: folder } = await admin
    .from("folders")
    .select("*")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!folder) {
    return NextResponse.json({ error: "Folder not found" }, { status: 404 });
  }

  const { data: updated, error } = await admin
    .from("folders")
    .update({ name: parsed.data.name })
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .select("*")
    .single();

  if (error || !updated) {
    const isDuplicate = error?.code === "23505";
    return NextResponse.json(
      {
        error: isDuplicate
          ? "A folder with that name already exists here."
          : error?.message || "Failed to rename folder",
      },
      { status: isDuplicate ? 409 : 500 }
    );
  }

  if (parsed.data.name !== folder.name) {
    await logActivity({
      tenantId: ctx.tenant.id,
      userId: ctx.userId,
      action: "folder_renamed",
      resourceType: "folder",
      resourceId: folder.id,
      metadata: { oldName: folder.name, newName: parsed.data.name },
    });
  }

  return NextResponse.json({ folder: updated });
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

  if (ctx.tenant.status !== "active") {
    return NextResponse.json({ error: "Workspace suspended" }, { status: 403 });
  }

  const { id } = await context.params;
  const admin = createAdminClient();

  const { data: folder } = await admin
    .from("folders")
    .select("*")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!folder) {
    return NextResponse.json({ error: "Folder not found" }, { status: 404 });
  }

  const isOwner = ctx.membership.role === "owner";
  if (!isOwner && folder.created_by !== ctx.userId) {
    return NextResponse.json(
      { error: "Only workspace owners or the folder creator can delete this folder." },
      { status: 403 }
    );
  }

  const { error } = await admin
    .from("folders")
    .delete()
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "folder_deleted",
    resourceType: "folder",
    resourceId: id,
    metadata: { folderName: folder.name },
  });

  return NextResponse.json({ deleted: true });
}

