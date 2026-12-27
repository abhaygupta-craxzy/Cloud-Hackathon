import { NextResponse } from "next/server";
import { z } from "zod";
import { MAX_FILE_VERSIONS } from "@/config/system";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

const BUCKET = "campusdrive-vault";
const uuidSchema = z.string().uuid();
const restoreSchema = z.object({
  versionId: z.string().uuid("Valid versionId is required"),
});

export async function POST(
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
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid file ID" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = restoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid restore payload" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: file } = await admin
    .from("files")
    .select("id, original_name, uploaded_by")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const isOwner = ctx.membership.role === "owner";
  if (!isOwner && file.uploaded_by !== ctx.userId) {
    return NextResponse.json(
      { error: "Only workspace owners or the file uploader can restore versions of this file." },
      { status: 403 }
    );
  }

  const { data: rpcData, error: rpcError } = await admin.rpc(
    "restore_file_version",
    {
      p_tenant_id: ctx.tenant.id,
      p_file_id: id,
      p_version_id: parsed.data.versionId,
      p_user_id: ctx.userId,
      p_max_versions: MAX_FILE_VERSIONS,
    }
  );

  if (rpcError || !rpcData || !rpcData.ok) {
    return NextResponse.json(
      { error: rpcError?.message || rpcData?.error || "Failed to restore file version" },
      { status: Number(rpcData?.status) || 500 }
    );
  }

  const orphanPaths: string[] = Array.isArray(rpcData.orphan_paths)
    ? rpcData.orphan_paths.filter((p: unknown): p is string => typeof p === "string" && p.length > 0)
    : [];
  if (orphanPaths.length > 0) {
    const { error: cleanupErr } = await admin.storage.from(BUCKET).remove(orphanPaths);
    if (cleanupErr) {
      console.error("Failed to remove evicted version storage objects:", orphanPaths, cleanupErr);
    }
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "file_restored",
    resourceType: "file",
    resourceId: id,
    metadata: {
      fileName: file.original_name,
      restoredFromVersion: rpcData.restored_from_version_number,
      newVersionNumber: rpcData.version_number,
    },
  });

  return NextResponse.json({
    restored: true,
    fileId: id,
    versionId: rpcData.version_id,
    versionNumber: rpcData.version_number,
    restoredFromVersionNumber: rpcData.restored_from_version_number,
    versionCount: rpcData.version_count,
  });
}
