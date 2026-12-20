import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const updateTenantSchema = z.object({
  tenantId: z.string().uuid(),
  status: z.enum(["active", "suspended"]),
});

export async function GET() {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.isPlatformAdmin) {
    return NextResponse.json(
      { error: "Forbidden: Platform Administrator access required." },
      { status: 403 }
    );
  }

  const admin = createAdminClient();
  const [tenantsRes, filesRes, membersRes] = await Promise.all([
    admin.from("tenants").select("*").order("created_at", { ascending: false }),
    admin.from("files").select("tenant_id, file_size"),
    admin.from("memberships").select("tenant_id").eq("status", "active"),
  ]);

  const tenants = tenantsRes.data ?? [];
  const files = filesRes.data ?? [];
  const members = membersRes.data ?? [];

  const fileStats = new Map<string, { count: number; bytes: number }>();
  for (const f of files) {
    const prev = fileStats.get(f.tenant_id) || { count: 0, bytes: 0 };
    prev.count += 1;
    prev.bytes += Number(f.file_size || 0);
    fileStats.set(f.tenant_id, prev);
  }

  const memberCounts = new Map<string, number>();
  for (const m of members) {
    memberCounts.set(m.tenant_id, (memberCounts.get(m.tenant_id) || 0) + 1);
  }

  const enrichedTenants = tenants.map((t) => {
    const fs = fileStats.get(t.id) || { count: 0, bytes: 0 };
    return {
      ...t,
      fileCount: fs.count,
      storageUsed: fs.bytes,
      memberCount: memberCounts.get(t.id) || 0,
    };
  });

  const totalStorageUsed = files.reduce((s, f) => s + Number(f.file_size || 0), 0);

  return NextResponse.json({
    tenants: enrichedTenants,
    platformStats: {
      totalTenants: tenants.length,
      activeTenants: tenants.filter((t) => t.status === "active").length,
      totalFiles: files.length,
      totalMembers: members.length,
      totalStorageUsed,
    },
  });
}

export async function PATCH(request: Request) {
  const ctx = await getTenantContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!ctx.isPlatformAdmin) {
    return NextResponse.json(
      { error: "Forbidden: Platform Administrator access required." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = updateTenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: updated, error } = await admin
    .from("tenants")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.tenantId)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message || "Failed to update tenant" }, { status: 500 });
  }

  return NextResponse.json({ tenant: updated });
}

