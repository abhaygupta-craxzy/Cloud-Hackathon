import { NextResponse } from "next/server";
import { z } from "zod";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await getTenantContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid tenant ID" }, { status: 400 });
  }

  if (!ctx.isPlatformAdmin) {
    if (!ctx.tenant || !ctx.membership) {
      return NextResponse.json({ error: "No active organization" }, { status: 403 });
    }
    if (ctx.tenant.status !== "active") {
      return NextResponse.json({ error: "Workspace suspended" }, { status: 403 });
    }
    if (ctx.tenant.id !== id) {
      return NextResponse.json(
        { error: "Forbidden: cannot access another tenant's usage." },
        { status: 403 }
      );
    }
  }

  const admin = createAdminClient();
  const [usageRes, filesCountRes, versionsRes] = await Promise.all([
    admin.rpc("get_tenant_usage", { p_tenant_id: id }),
    admin
      .from("files")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", id),
    admin
      .from("file_versions")
      .select("file_size")
      .eq("tenant_id", id),
  ]);

  if (usageRes.error) {
    return NextResponse.json({ error: usageRes.error.message }, { status: 500 });
  }

  const row = Array.isArray(usageRes.data) ? usageRes.data[0] : usageRes.data;
  if (!row) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  const usedBytes = Number(row.used_bytes ?? 0);
  const quotaBytes = Number(row.quota_bytes ?? 0);
  const availableBytes = Number(row.available_bytes ?? Math.max(0, quotaBytes - usedBytes));
  const usagePercentage =
    quotaBytes > 0
      ? Math.min(100, Math.round((usedBytes / quotaBytes) * 10000) / 100)
      : 0;

  const versionRows = versionsRes.data ?? [];
  const logicalBytes = versionRows.reduce((sum, v) => sum + Number(v.file_size || 0), 0);
  const savedBytes = Math.max(0, logicalBytes - usedBytes);

  return NextResponse.json({
    tenantId: id,
    usedBytes,
    quotaBytes,
    availableBytes,
    usagePercentage,
    fileCount: filesCountRes.count ?? 0,
    versionCount: versionRows.length,
    logicalBytes,
    savedBytes,
  });
}
