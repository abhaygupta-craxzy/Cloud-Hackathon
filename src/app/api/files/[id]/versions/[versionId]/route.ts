import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

const BUCKET = "campusdrive-vault";
const uuidSchema = z.string().uuid();

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; versionId: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.tenant || !ctx.membership) {
    return NextResponse.json({ error: "No active organization" }, { status: 403 });
  }
  if (ctx.tenant.status !== "active") {
    return NextResponse.json({ error: "Workspace suspended" }, { status: 403 });
  }

  const { id, versionId } = await context.params;
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(versionId).success) {
    return NextResponse.json({ error: "Invalid file or version ID" }, { status: 400 });
  }

  const isDownload = new URL(request.url).searchParams.get("download") === "1";

  const admin = createAdminClient();
  const { data: version } = await admin
    .from("file_versions")
    .select(
      "id, file_id, version_number, original_name, storage_path, mime_type, file_size, created_at"
    )
    .eq("id", versionId)
    .eq("file_id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!version) {
    return NextResponse.json({ error: "File version not found" }, { status: 404 });
  }

  const { data: signed, error: signError } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(version.storage_path, 120, {
      download: isDownload ? version.original_name : false,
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
      resourceId: id,
      metadata: {
        fileName: version.original_name,
        versionNumber: version.version_number,
      },
    });
  }

  return NextResponse.json({
    url: signed.signedUrl,
    version: {
      id: version.id,
      file_id: version.file_id,
      version_number: version.version_number,
      original_name: version.original_name,
      mime_type: version.mime_type,
      file_size: version.file_size,
      created_at: version.created_at,
    },
  });
}
