import { NextResponse } from "next/server";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getTenantContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let storageUsed: number | null = null;
  let storageLimit: number | null = null;

  if (ctx.tenant) {
    const admin = createAdminClient();
    const { data: usageRows, error } = await admin.rpc("get_tenant_usage", {
      p_tenant_id: ctx.tenant.id,
    });
    const row = Array.isArray(usageRows) ? usageRows[0] : usageRows;

    if (!error && row) {
      storageUsed = Number(row.used_bytes ?? 0);
      storageLimit = Number(row.quota_bytes ?? ctx.tenant.storage_limit);
    }
  }

  return NextResponse.json({ ...ctx, storageUsed, storageLimit }, { status: 200 });
}
