import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

const acceptSchema = z.object({
  token: z.string().trim().min(10, "Invalid invitation token"),
});

export async function POST(request: Request) {
  const ctx = await getTenantContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (ctx.tenant) {
    return NextResponse.json(
      { error: "You are already a member of an organization." },
      { status: 409 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = acceptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid invitation token" }, { status: 400 });
  }

  const tokenHash = crypto
    .createHash("sha256")
    .update(parsed.data.token)
    .digest("hex");

  const admin = createAdminClient();
  const { data: invite, error } = await admin
    .from("invitations")
    .select("*")
    .eq("token_hash", tokenHash)
    .is("accepted_at", null)
    .maybeSingle();

  if (error || !invite) {
    return NextResponse.json(
      { error: "Invitation not found or already used." },
      { status: 404 }
    );
  }

  if (new Date(invite.expires_at).getTime() < Date.now()) {
    return NextResponse.json(
      { error: "This invitation has expired." },
      { status: 410 }
    );
  }

  if (invite.email.toLowerCase() !== ctx.email.toLowerCase()) {
    return NextResponse.json(
      { error: `This invitation was issued for ${invite.email}. Please sign in with that email.` },
      { status: 403 }
    );
  }

  const { error: memberError } = await admin.from("memberships").insert({
    tenant_id: invite.tenant_id,
    user_id: ctx.userId,
    role: invite.role,
    status: "active",
  });

  if (memberError) {
    return NextResponse.json({ error: memberError.message }, { status: 500 });
  }

  await admin
    .from("invitations")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.id);

  await logActivity({
    tenantId: invite.tenant_id,
    userId: ctx.userId,
    action: "member_joined",
    resourceType: "member",
    resourceId: ctx.userId,
    metadata: { email: ctx.email, role: invite.role },
  });

  return NextResponse.json({ success: true, tenantId: invite.tenant_id }, { status: 200 });
}

