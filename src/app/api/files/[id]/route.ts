import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

const BUCKET = "campusdrive-vault";

const patchSchema = z.object({
  original_name: z.string().trim().min(1).max(200).optional(),
  folder_id: z.string().uuid().nullable().optional(),
});

export async function GET(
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

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const isDownload = searchParams.get("download") === "1";

  const admin = createAdminClient();
  const { data: file } = await admin
    .from("files")
    .select("*")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const { data: signed, error: signError } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(file.storage_path, 120, {
      download: isDownload ? file.original_name : false,
    });

  if (signError || !signed) {
    return NextResponse.json(
      { error: signError?.message || "Could not generate signed URL" },
      { status: 500 }
    );
  }

  if (isDownload) {
    await logActivity({
      tenantId: ctx.tenant.id,
      userId: ctx.userId,
      action: "file_downloaded",
      resourceType: "file",
      resourceId: file.id,
      metadata: { fileName: file.original_name },
    });
  }

  return NextResponse.json({
    url: signed.signedUrl,
    file: {
      id: file.id,
      tenant_id: file.tenant_id,
      folder_id: file.folder_id,
      original_name: file.original_name,
      mime_type: file.mime_type,
      file_type: file.file_type,
      file_size: file.file_size,
      uploaded_by: file.uploaded_by,
      current_version_id: file.current_version_id,
      version_count: file.version_count,
      created_at: file.created_at,
      updated_at: file.updated_at,
    },
  });
}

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

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: file } = await admin
    .from("files")
    .select("*")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const isOwner = ctx.membership.role === "owner";
  if (!isOwner && file.uploaded_by !== ctx.userId) {
    return NextResponse.json(
      { error: "Only workspace owners or the file uploader can modify this file." },
      { status: 403 }
    );
  }

  if (parsed.data.folder_id) {
    const { data: folder } = await admin
      .from("folders")
      .select("id")
      .eq("id", parsed.data.folder_id)
      .eq("tenant_id", ctx.tenant.id)
      .maybeSingle();
    if (!folder) {
      return NextResponse.json({ error: "Target folder not found" }, { status: 404 });
    }
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.original_name !== undefined) {
    updates.original_name = parsed.data.original_name;
  }
  if (parsed.data.folder_id !== undefined) {
    updates.folder_id = parsed.data.folder_id;
  }

  const { data: updated, error } = await admin
    .from("files")
    .update(updates)
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .select("*, uploader:uploaded_by(full_name, email)")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message || "Update failed" }, { status: 500 });
  }

  if (parsed.data.original_name && parsed.data.original_name !== file.original_name) {
    await logActivity({
      tenantId: ctx.tenant.id,
      userId: ctx.userId,
      action: "file_renamed",
      resourceType: "file",
      resourceId: file.id,
      metadata: { oldName: file.original_name, newName: parsed.data.original_name },
    });
  }

  if (parsed.data.folder_id !== undefined && parsed.data.folder_id !== file.folder_id) {
    await logActivity({
      tenantId: ctx.tenant.id,
      userId: ctx.userId,
      action: "file_moved",
      resourceType: "file",
      resourceId: file.id,
      metadata: { fileName: updated.original_name, targetFolderId: parsed.data.folder_id },
    });
  }

  return NextResponse.json({ file: updated });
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

  const { data: file } = await admin
    .from("files")
    .select("*")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const isOwner = ctx.membership.role === "owner";
  if (!isOwner && file.uploaded_by !== ctx.userId) {
    return NextResponse.json(
      { error: "Only workspace owners or the file uploader can delete this file." },
      { status: 403 }
    );
  }

  // Atomically delete logical file + versions and collect unreferenced blob paths
  const { data: rpcData, error: rpcError } = await admin.rpc(
    "delete_file_and_collect_orphans",
    {
      p_tenant_id: ctx.tenant.id,
      p_file_id: id,
    }
  );

  if (rpcError || !rpcData || !rpcData.ok) {
    return NextResponse.json(
      { error: rpcError?.message || rpcData?.error || "Failed to delete file" },
      { status: Number(rpcData?.status) || 500 }
    );
  }

  const orphanPaths: string[] = Array.isArray(rpcData.orphan_paths)
    ? rpcData.orphan_paths.filter((p: unknown): p is string => typeof p === "string" && p.length > 0)
    : [];
  if (orphanPaths.length > 0) {
    const { error: storageError } = await admin.storage
      .from(BUCKET)
      .remove(orphanPaths);
    if (storageError) {
      console.error("Failed to remove deleted file storage objects:", orphanPaths, storageError);
    }
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "file_deleted",
    resourceType: "file",
    resourceId: file.id,
    metadata: { fileName: file.original_name, fileSize: file.file_size },
  });

  return NextResponse.json({ deleted: true });
}

