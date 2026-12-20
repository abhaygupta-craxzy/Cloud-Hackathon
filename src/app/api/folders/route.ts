import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

const createFolderSchema = z.object({
  name: z.string().trim().min(1, "Folder name is required").max(120),
  parent_folder_id: z.string().uuid().nullable().optional(),
});

export async function GET(request: Request) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.tenant || !ctx.membership) {
    return NextResponse.json({ error: "No active organization" }, { status: 403 });
  }
  if (ctx.tenant.status !== "active") {
    return NextResponse.json({ error: "Workspace suspended" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const parentId = searchParams.get("parentId");

  const admin = createAdminClient();
  let query = admin
    .from("folders")
    .select("*")
    .eq("tenant_id", ctx.tenant.id);

  if (parentId === "root") {
    query = query.is("parent_folder_id", null);
  } else if (parentId) {
    query = query.eq("parent_folder_id", parentId);
  }

  const { data: folders, error } = await query.order("name", { ascending: true });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ folders: folders ?? [] });
}

export async function POST(request: Request) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.tenant || !ctx.membership) {
    return NextResponse.json({ error: "No active organization" }, { status: 403 });
  }
  if (ctx.tenant.status !== "active") {
    return NextResponse.json({ error: "Workspace suspended" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createFolderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid folder data" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const parentId = parsed.data.parent_folder_id ?? null;

  if (parentId) {
    const { data: parentFolder } = await admin
      .from("folders")
      .select("id")
      .eq("id", parentId)
      .eq("tenant_id", ctx.tenant.id)
      .maybeSingle();

    if (!parentFolder) {
      return NextResponse.json({ error: "Parent folder not found" }, { status: 404 });
    }
  }

  const { data: folder, error } = await admin
    .from("folders")
    .insert({
      tenant_id: ctx.tenant.id,
      name: parsed.data.name,
      parent_folder_id: parentId,
      created_by: ctx.userId,
    })
    .select("*")
    .single();

  if (error || !folder) {
    const isDuplicate = error?.code === "23505";
    return NextResponse.json(
      { error: isDuplicate ? "A folder with that name already exists here." : error?.message || "Failed to create folder" },
      { status: isDuplicate ? 409 : 500 }
    );
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "folder_created",
    resourceType: "folder",
    resourceId: folder.id,
    metadata: { folderName: folder.name },
  });

  return NextResponse.json({ folder }, { status: 201 });
}

