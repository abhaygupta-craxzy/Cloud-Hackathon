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
    const { data: files, error } = await admin
      .from("files")
      .select("file_size")
      .eq("tenant_id", ctx.tenant.id);

    if (!error && files) {
      storageUsed = files.reduce((sum, f) => sum + Number(f.file_size || 0), 0);
      storageLimit = Number(ctx.tenant.storage_limit);
    }
  }

  return NextResponse.json({ ...ctx, storageUsed, storageLimit }, { status: 200 });
}
