import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { SHARE_LINK_EXPIRY_MINUTES, SHARE_LINK_EXPIRY_MS } from "@/config/system";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

function resolveTrustedOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;

  const vercelUrl = process.env.VERCEL_URL?.trim().replace(/\/+$/, "");
  if (vercelUrl) {
    return vercelUrl.startsWith("http") ? vercelUrl : `https://${vercelUrl}`;
  }

  return "http://localhost:3000";
}

export async function GET(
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
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid file ID" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: file } = await admin
    .from("files")
    .select("id")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const { data: links, error } = await admin
    .from("share_links")
    .select("id, file_id, version_id, created_by, expires_at, revoked_at, access_count, last_accessed_at, created_at")
    .eq("file_id", id)
    .eq("tenant_id", ctx.tenant.id)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ shareLinks: links ?? [] });
}

export async function POST(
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
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid file ID" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: file } = await admin
    .from("files")
    .select("id, original_name, uploaded_by, current_version_id")
    .eq("id", id)
    .eq("tenant_id", ctx.tenant.id)
    .maybeSingle();

  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const isOwner = ctx.membership.role === "owner";
  if (!isOwner && file.uploaded_by !== ctx.userId) {
    return NextResponse.json(
      { error: "Only workspace owners or the file uploader can share this file." },
      { status: 403 }
    );
  }

  const rawToken = crypto.randomBytes(24).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + SHARE_LINK_EXPIRY_MS).toISOString();

  const { data: shareLink, error } = await admin
    .from("share_links")
    .insert({
      tenant_id: ctx.tenant.id,
      file_id: file.id,
      version_id: file.current_version_id ?? null,
      token_hash: tokenHash,
      created_by: ctx.userId,
      expires_at: expiresAt,
    })
    .select("id, file_id, version_id, expires_at, created_at")
    .single();

  if (error || !shareLink) {
    return NextResponse.json(
      { error: error?.message || "Failed to create share link" },
      { status: 500 }
    );
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "file_shared",
    resourceType: "file",
    resourceId: file.id,
    metadata: {
      fileName: file.original_name,
      shareId: shareLink.id,
      expiresInMinutes: SHARE_LINK_EXPIRY_MINUTES,
      expiresAt,
    },
  });

  const origin = resolveTrustedOrigin();
  const shareUrl = `${origin}/s/${rawToken}`;

  return NextResponse.json(
    {
      shareLink,
      token: rawToken,
      shareUrl,
      expiresInMinutes: SHARE_LINK_EXPIRY_MINUTES,
    },
    { status: 201 }
  );
}
