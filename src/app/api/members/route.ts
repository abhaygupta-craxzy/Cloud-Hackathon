import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

export const dynamic = "force-dynamic";

const inviteSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  role: z.enum(["tenant_admin", "tenant_member"]).default("tenant_member"),
});

export async function GET() {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.tenant || !ctx.membership) {
    return NextResponse.json({ error: "No active organization" }, { status: 403 });
  }
  if (ctx.tenant.status !== "active") {
    return NextResponse.json({ error: "Workspace suspended" }, { status: 403 });
  }

  const admin = createAdminClient();
  const [membersRes, invitesRes] = await Promise.all([
    admin
      .from("memberships")
      .select("id, tenant_id, user_id, role, status, created_at, profiles:user_id(id, full_name, email)")
      .eq("tenant_id", ctx.tenant.id)
      .order("created_at", { ascending: true }),
    ctx.membership.role === "tenant_admin"
      ? admin
          .from("invitations")
          .select("id, tenant_id, email, role, expires_at, accepted_at, created_at")
          .eq("tenant_id", ctx.tenant.id)
          .is("accepted_at", null)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (membersRes.error) {
    return NextResponse.json({ error: membersRes.error.message }, { status: 500 });
  }

  return NextResponse.json({
    members: membersRes.data ?? [],
    invitations: invitesRes.data ?? [],
  });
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
  if (ctx.membership.role !== "tenant_admin") {
    return NextResponse.json(
      { error: "Only tenant administrators can invite members." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid invitation data" },
      { status: 400 }
    );
  }

  const rawToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const admin = createAdminClient();
  const { data: invitation, error } = await admin
    .from("invitations")
    .insert({
      tenant_id: ctx.tenant.id,
      email: parsed.data.email.toLowerCase(),
      role: parsed.data.role,
      token_hash: tokenHash,
      invited_by: ctx.userId,
      expires_at: expiresAt,
    })
    .select("id, tenant_id, email, role, expires_at, created_at")
    .single();

  if (error || !invitation) {
    return NextResponse.json(
      { error: error?.message || "Failed to create invitation" },
      { status: 500 }
    );
  }

  await logActivity({
    tenantId: ctx.tenant.id,
    userId: ctx.userId,
    action: "member_invited",
    resourceType: "invitation",
    resourceId: invitation.id,
    metadata: { email: parsed.data.email, role: parsed.data.role },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";
  const invitePath = `/register?invite=${rawToken}`;
  const inviteUrl = appUrl ? `${appUrl}${invitePath}` : invitePath;

  return NextResponse.json(
    { invitation, inviteToken: rawToken, inviteUrl },
    { status: 201 }
  );
}

