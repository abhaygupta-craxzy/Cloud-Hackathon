import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
import { MAX_FILE_VERSIONS } from "@/config/system";
import { computeSha256, validateUploadedFile } from "@/lib/files/validation";
import { getFileCategory, sanitizeFileName } from "@/lib/utils";
import { logActivity } from "@/lib/activity";

const BUCKET = "campusdrive-vault";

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
  const folderId = searchParams.get("folderId");
  const search = searchParams.get("search")?.trim() || "";
  const fileType = searchParams.get("type")?.trim() || "";
  const sortBy = searchParams.get("sortBy") || "created_at";
  const sortDir = searchParams.get("sortDir") === "asc" ? true : false;

  const allowedSortCols = new Set(["original_name", "file_size", "created_at", "updated_at"]);
  const orderCol = allowedSortCols.has(sortBy) ? sortBy : "created_at";

  const admin = createAdminClient();
  let query = admin
    .from("files")
    .select("id, tenant_id, folder_id, original_name, mime_type, file_type, file_size, uploaded_by, current_version_id, version_count, created_at, updated_at, uploader:uploaded_by(full_name, email)")
    .eq("tenant_id", ctx.tenant.id);

  if (folderId === "root") {
    query = query.is("folder_id", null);
  } else if (folderId) {
    query = query.eq("folder_id", folderId);
  }

  if (search) {
    query = query.ilike("original_name", `%${search}%`);
  }

  if (fileType && fileType !== "all") {
    query = query.eq("file_type", fileType);
  }

  const { data: files, error } = await query.order(orderCol, { ascending: sortDir });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ files: files ?? [] });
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

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 });
  }

  const file = formData.get("file");
  const folderIdRaw = formData.get("folderId");
  const folderId =
    typeof folderIdRaw === "string" && folderIdRaw.trim() && folderIdRaw !== "root"
      ? folderIdRaw.trim()
      : null;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const validation = validateUploadedFile(
    file.name,
    file.type || "",
    file.size,
    buffer
  );

  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.error },
      { status: validation.status }
    );
  }

  const admin = createAdminClient();

  // Verify folder belongs to current tenant if specified
  if (folderId) {
    const { data: folder } = await admin
      .from("folders")
      .select("id")
      .eq("id", folderId)
      .eq("tenant_id", ctx.tenant.id)
      .maybeSingle();

    if (!folder) {
      return NextResponse.json({ error: "Target folder not found" }, { status: 404 });
    }
  }

  const contentHash = computeSha256(buffer);
  const fileCategory = getFileCategory(validation.mimeType, file.name);

  // Always upload to a unique Storage path; the transactional RPC is the sole
  // authority for quota enforcement and tenant-scoped deduplication.
  const safeName = sanitizeFileName(file.name);
  const uploadedStoragePath = `${ctx.tenant.id}/${crypto.randomUUID()}-${safeName}`;

  const { error: uploadError } = await admin.storage
    .from(BUCKET)
    .upload(uploadedStoragePath, buffer, {
      contentType: validation.mimeType,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  // Commit atomically via concurrency-safe RPC (locks tenant row, enforces quota,
  // reuses existing blob if identical, creates version, and enforces 3-version retention)
  const { data: rpcData, error: rpcError } = await admin.rpc(
    "commit_file_upload",
    {
      p_tenant_id: ctx.tenant.id,
      p_folder_id: folderId,
      p_user_id: ctx.userId,
      p_original_name: file.name,
      p_storage_path: uploadedStoragePath,
      p_mime_type: validation.mimeType,
      p_file_type: fileCategory,
      p_file_size: buffer.length,
      p_content_hash: contentHash,
      p_max_versions: MAX_FILE_VERSIONS,
    }
  );

  if (rpcError || !rpcData || !rpcData.ok) {
    await admin.storage.from(BUCKET).remove([uploadedStoragePath]);

    if (rpcData?.status === 403 && rpcData?.used_bytes !== undefined) {
      const usedBytes = Number(rpcData.used_bytes);
      const requestedBytes = Number(rpcData.requested_bytes);
      const availableBytes = Number(rpcData.available_bytes);
      const quotaBytes = Number(rpcData.quota_bytes);
      return NextResponse.json(
        {
          error: `Tenant storage quota exceeded. Used: ${usedBytes} bytes, Requested: ${requestedBytes} bytes, Available: ${availableBytes} bytes (Quota: ${quotaBytes} bytes).`,
          usedBytes,
          requestedBytes,
          availableBytes,
          quotaBytes,
        },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: rpcError?.message || rpcData?.error || "Failed to commit file upload" },
      { status: Number(rpcData?.status) || 500 }
    );
  }

  // Clean up any orphaned storage objects (including uploadedStoragePath when deduplicated,
  // or evicted >3rd versions whose ref_count dropped to 0)
  const orphanPaths: string[] = Array.isArray(rpcData.orphan_paths)
    ? rpcData.orphan_paths.filter((p: unknown): p is string => typeof p === "string" && p.length > 0)
    : [];
  if (orphanPaths.length > 0) {
    const { error: cleanupErr } = await admin.storage.from(BUCKET).remove(orphanPaths);
    if (cleanupErr) {
      console.error("Failed to remove orphaned storage objects:", orphanPaths, cleanupErr);
    }
  }

  const { data: record, error: fetchError } = await admin
    .from("files")
    .select("id, tenant_id, folder_id, original_name, mime_type, file_type, file_size, uploaded_by, current_version_id, version_count, created_at, updated_at, uploader:uploaded_by(full_name, email)")
    .eq("id", rpcData.file_id)
    .eq("tenant_id", ctx.tenant.id)
    .single();

  if (fetchError || !record) {
    return NextResponse.json(
      { error: fetchError?.message || "File committed but failed to load metadata" },
      { status: 500 }
    );
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "file_uploaded",
    resourceType: "file",
    resourceId: record.id,
    metadata: {
      fileName: file.name,
      fileSize: buffer.length,
      fileType: fileCategory,
      versionNumber: rpcData.version_number,
      deduplicated: Boolean(rpcData.deduplicated),
    },
  });

  return NextResponse.json(
    {
      file: record,
      deduplicated: Boolean(rpcData.deduplicated),
      versionNumber: rpcData.version_number,
      logicalBytes: buffer.length,
      physicalBytesAdded: rpcData.deduplicated ? 0 : buffer.length,
    },
    { status: 201 }
  );
}

