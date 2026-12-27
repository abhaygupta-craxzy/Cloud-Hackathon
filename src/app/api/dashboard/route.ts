import { NextResponse } from "next/server";
import { getTenantContext } from "@/lib/auth/context";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getTenantContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!ctx.tenant || !ctx.membership) {
    return NextResponse.json({ error: "No active organization workspace" }, { status: 403 });
  }
  if (ctx.tenant.status !== "active") {
    return NextResponse.json({ error: "Organization workspace is suspended" }, { status: 403 });
  }

  const admin = createAdminClient();
  const tenantId = ctx.tenant.id;

  const [filesRes, foldersRes, membersRes, activityRes, usageRes, blobsRes, versionsRes] = await Promise.all([
    admin
      .from("files")
      .select("id, original_name, file_type, file_size, mime_type, folder_id, created_at, updated_at, uploaded_by, current_version_id, version_count, profiles:uploaded_by(full_name, email)")
      .eq("tenant_id", tenantId)
      .order("updated_at", { ascending: false }),
    admin
      .from("folders")
      .select("id, name, parent_folder_id, created_at")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false }),
    admin
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("status", "active"),
    admin
      .from("activity_logs")
      .select("id, action, resource_type, resource_id, metadata, created_at, user_id, profiles:user_id(full_name, email)")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(12),
    admin.rpc("get_tenant_usage", { p_tenant_id: tenantId }),
    admin
      .from("tenant_blobs")
      .select("byte_size, created_at")
      .eq("tenant_id", tenantId)
      .gt("ref_count", 0)
      .order("created_at", { ascending: true }),
    admin
      .from("file_versions")
      .select("file_size")
      .eq("tenant_id", tenantId),
  ]);

  const files = filesRes.data ?? [];
  const folders = foldersRes.data ?? [];
  const usageRow = Array.isArray(usageRes.data) ? usageRes.data[0] : usageRes.data;
  const activeBlobs = blobsRes.data ?? [];
  const versionRows = versionsRes.data ?? [];

  const storageUsed = usageRow
    ? Number(usageRow.used_bytes ?? 0)
    : files.reduce((sum, f) => sum + Number(f.file_size || 0), 0);
  const storageLimit = usageRow
    ? Number(usageRow.quota_bytes ?? ctx.tenant.storage_limit)
    : Number(ctx.tenant.storage_limit);
  const remainingStorage = usageRow
    ? Number(usageRow.available_bytes ?? Math.max(0, storageLimit - storageUsed))
    : Math.max(0, storageLimit - storageUsed);
  const logicalBytes = versionRows.reduce((sum, v) => sum + Number(v.file_size || 0), 0);
  const savedBytes = Math.max(0, logicalBytes - storageUsed);

  // Build genuine storage-over-time series from active retained blobs' creation dates
  const dailyAdded = new Map<string, number>();
  for (const b of activeBlobs) {
    const day = new Date(b.created_at).toISOString().slice(0, 10);
    dailyAdded.set(day, (dailyAdded.get(day) ?? 0) + Number(b.byte_size || 0));
  }
  let runningBytes = 0;
  const storageHistory = Array.from(dailyAdded.entries()).map(([date, addedBytes]) => {
    runningBytes += addedBytes;
    return {
      date,
      usedBytes: runningBytes,
      usedMb: Number((runningBytes / (1024 * 1024)).toFixed(2)),
    };
  });

  const breakdownMap: Record<string, { category: string; bytes: number; count: number }> = {
    document: { category: "Documents", bytes: 0, count: 0 },
    image: { category: "Images", bytes: 0, count: 0 },
    spreadsheet: { category: "Spreadsheets", bytes: 0, count: 0 },
    presentation: { category: "Presentations", bytes: 0, count: 0 },
    archive: { category: "Archives", bytes: 0, count: 0 },
    other: { category: "Other", bytes: 0, count: 0 },
  };

  for (const f of files) {
    const key = breakdownMap[f.file_type] ? f.file_type : "other";
    breakdownMap[key].bytes += Number(f.file_size || 0);
    breakdownMap[key].count += 1;
  }

  return NextResponse.json({
    tenant: ctx.tenant,
    membership: ctx.membership,
    stats: {
      totalFiles: files.length,
      totalFolders: folders.length,
      totalMembers: membersRes.count ?? 1,
      storageUsed,
      storageLimit,
      remainingStorage,
      logicalBytes,
      savedBytes,
      versionCount: versionRows.length,
    },
    storageHistory,
    breakdown: Object.values(breakdownMap),
    recentFiles: files.slice(0, 8),
    recentFolders: folders.slice(0, 4),
    recentActivity: activityRes.data ?? [],
  });
}

