import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const BUCKET = "campusdrive-vault";
const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const trimmed = (token || "").trim();

  if (!trimmed || trimmed.length < 16 || trimmed.length > 128) {
    return NextResponse.json(
      { error: "Invalid share link token." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const tokenHash = crypto.createHash("sha256").update(trimmed).digest("hex");
  const admin = createAdminClient();

  const { data: share, error } = await admin
    .from("share_links")
    .select(
      "id, version_id, expires_at, revoked_at, access_count, file:file_id(id, original_name, storage_path), version:version_id(id, original_name, storage_path)"
    )
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error || !share) {
    return NextResponse.json(
      { error: "Share link not found." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  if (share.revoked_at) {
    return NextResponse.json(
      { error: "This share link has been revoked and is no longer valid." },
      { status: 410, headers: NO_STORE_HEADERS }
    );
  }

  const remainingMs = new Date(share.expires_at).getTime() - Date.now();
  if (remainingMs <= 0) {
    return NextResponse.json(
      { error: "This share link has expired (10-minute limit)." },
      { status: 410, headers: NO_STORE_HEADERS }
    );
  }

  const fileObj = Array.isArray(share.file) ? share.file[0] : share.file;
  const verObj = Array.isArray(share.version) ? share.version[0] : share.version;

  // Never fall back to current file if the link was pinned to a specific version
  const storagePath = share.version_id ? verObj?.storage_path : fileObj?.storage_path;
  const downloadName = share.version_id ? verObj?.original_name : fileObj?.original_name;

  if (!storagePath || !downloadName) {
    return NextResponse.json(
      { error: "Shared file version is no longer available." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  // Cap signed URL TTL so it never outlives the share link's 10-minute expiry window
  const signedTtlSeconds = Math.max(1, Math.min(60, Math.floor(remainingMs / 1000)));
  const { data: signed, error: signError } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, signedTtlSeconds, {
      download: downloadName,
    });

  if (signError || !signed) {
    return NextResponse.json(
      { error: "Unable to generate temporary download link." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  await admin
    .from("share_links")
    .update({
      access_count: (share.access_count ?? 0) + 1,
      last_accessed_at: new Date().toISOString(),
    })
    .eq("id", share.id);

  return NextResponse.redirect(signed.signedUrl, {
    status: 302,
    headers: NO_STORE_HEADERS,
  });
}
