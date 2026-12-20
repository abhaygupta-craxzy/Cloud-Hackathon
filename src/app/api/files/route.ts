import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  getFileCategory,
  sanitizeFileName,
} from "@/lib/utils";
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
    .select("*, uploader:uploaded_by(full_name, email)")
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

  if (file.size <= 0) {
    return NextResponse.json({ error: "File is empty" }, { status: 400 });
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 50 MB per-file upload limit." },
      { status: 413 }
    );
  }

  const mimeType = file.type || "application/octet-stream";
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return NextResponse.json(
      { error: `Unsupported file type (${mimeType}). Supported: PDF, Office docs, PNG/JPG/WEBP, TXT, CSV, ZIP.` },
      { status: 415 }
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

  // Server-side quota enforcement before upload
  const { data: existingFiles } = await admin
    .from("files")
    .select("file_size")
    .eq("tenant_id", ctx.tenant.id);

  const usedBytes = (existingFiles ?? []).reduce(
    (sum, item) => sum + Number(item.file_size || 0),
    0
  );

  if (usedBytes + file.size > ctx.tenant.storage_limit) {
    return NextResponse.json(
      { error: "Organization storage quota exceeded. Delete files or contact your administrator." },
      { status: 403 }
    );
  }

  const safeName = sanitizeFileName(file.name);
  const storagePath = `${ctx.tenant.id}/${crypto.randomUUID()}-${safeName}`;
  const arrayBuffer = await file.arrayBuffer();

  const { error: uploadError } = await admin.storage
    .from(BUCKET)
    .upload(storagePath, Buffer.from(arrayBuffer), {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const fileCategory = getFileCategory(mimeType, file.name);

  const { data: record, error: dbError } = await admin
    .from("files")
    .insert({
      tenant_id: ctx.tenant.id,
      folder_id: folderId,
      original_name: file.name,
      storage_path: storagePath,
      mime_type: mimeType,
      file_type: fileCategory,
      file_size: file.size,
      uploaded_by: ctx.userId,
    })
    .select("*, uploader:uploaded_by(full_name, email)")
    .single();

  if (dbError || !record) {
    await admin.storage.from(BUCKET).remove([storagePath]);
    return NextResponse.json(
      { error: dbError?.message || "Failed to save file metadata" },
      { status: 500 }
    );
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "file_uploaded",
    resourceType: "file",
    resourceId: record.id,
    metadata: { fileName: file.name, fileSize: file.size, fileType: fileCategory },
  });

  return NextResponse.json({ file: record }, { status: 201 });
}

