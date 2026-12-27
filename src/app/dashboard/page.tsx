"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Files,
  FolderOpen,
  HardDrive,
  Users,
  Upload,
  ArrowUpRight,
  Clock,
  Loader2,
  Eye,
  Download,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { AppShell } from "@/components/layout/app-shell";
import { FileTypeBadge } from "@/components/vault/file-icon";
import { FilePreviewModal } from "@/components/vault/preview-modal";
import { TENANT_QUOTA_BYTES } from "@/config/system";
import { formatBytes, formatRelativeTime } from "@/lib/utils";
import type { ActivityLog, Membership, Tenant, VaultFile } from "@/types/database";
import { useToast } from "@/components/ui/toast";

interface DashboardResponse {
  tenant: Tenant;
  membership: Membership;
  stats: {
    totalFiles: number;
    totalFolders: number;
    totalMembers: number;
    storageUsed: number;
    storageLimit: number;
    remainingStorage: number;
    logicalBytes?: number;
    savedBytes?: number;
    versionCount?: number;
  };
  storageHistory?: { date: string; usedBytes: number; usedMb: number }[];
  breakdown: { category: string; bytes: number; count: number }[];
  recentFiles: VaultFile[];
  recentActivity: ActivityLog[];
}

const SEGMENT_COLORS: Record<string, string> = {
  Documents: "#5c85e6",
  Images: "#8b7ee8",
  Spreadsheets: "#4c9a73",
  Presentations: "#c98a2c",
  Archives: "#c86a7d",
  Other: "#64748b",
};

export default function DashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewFile, setPreviewFile] = useState<VaultFile | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  async function handleDownload(file: VaultFile) {
    const res = await fetch(`/api/files/${file.id}?download=1`);
    const payload = await res.json();
    if (!res.ok || !payload.url) {
      toast({ title: "Download failed", description: payload.error, type: "error" });
      return;
    }
    window.open(payload.url, "_blank", "noopener,noreferrer");
  }

  const stats = data?.stats;
  const used = stats?.storageUsed ?? 0;
  const limit = stats?.storageLimit ?? TENANT_QUOTA_BYTES;

  return (
    <AppShell storageUsed={used} storageLimit={limit}>
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--accent-dashboard)" }} />
        </div>
      ) : !data ? (
        <div className="glass-card rounded-2xl p-8 text-center">
          <p className="text-sm text-[var(--text-secondary)]">Unable to load workspace metrics.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">
                  {data.tenant.name}
                </h1>
                <span
                  className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: "var(--accent-security-tint)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--accent-security)",
                  }}
                >
                  Active Vault
                </span>
              </div>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">
                Isolated multi-tenant workspace · {data.tenant.organization_type}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                href="/folders"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--glass-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--bg-recessed)] transition-colors"
              >
                <FolderOpen className="h-3.5 w-3.5" style={{ color: "var(--accent-folders)" }} />
                Browse Folders
              </Link>
              <Link
                href="/files"
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-colors shadow-xs"
                style={{ backgroundColor: "var(--accent-files)" }}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Files
              </Link>
            </div>
          </div>

          {/* Segmented Storage Bar */}
          <div className="glass-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-main)]">Storage Quota Breakdown</h2>
                {(stats?.savedBytes ?? 0) > 0 && (
                  <p className="text-xs font-medium mt-0.5" style={{ color: "var(--accent-security)" }}>
                    Deduplication saved {formatBytes(stats?.savedBytes ?? 0)} ({formatBytes(stats?.logicalBytes ?? 0)} logical across {stats?.versionCount ?? 0} versions)
                  </p>
                )}
              </div>
              <span className="text-xs font-mono text-[var(--text-secondary)] tabular-nums">
                {formatBytes(used)} of {formatBytes(limit)} Used ({formatBytes(stats?.remainingStorage ?? 0)} free)
              </span>
            </div>

            <div className="h-3.5 w-full rounded-xl bg-[var(--bg-recessed)] border border-[var(--border-subtle)] overflow-hidden flex gap-0.5 p-0.5">
              {data.breakdown.map((seg) => {
                const pct = (seg.bytes / Math.max(1, limit)) * 100;
                if (pct <= 0) return null;
                return (
                  <div
                    key={seg.category}
                    title={`${seg.category}: ${formatBytes(seg.bytes)} (${seg.count} files)`}
                    style={{
                      width: `${Math.max(1.5, pct)}%`,
                      backgroundColor: SEGMENT_COLORS[seg.category] || "#64748b",
                    }}
                    className="h-full rounded-lg transition-all"
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--text-secondary)]">
              {data.breakdown.map((seg) => (
                <div key={seg.category} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: SEGMENT_COLORS[seg.category] || "#64748b" }}
                  />
                  <span className="font-medium text-[var(--text-main)]">{seg.category}</span>
                  <span className="text-[var(--text-muted)] tabular-nums">({formatBytes(seg.bytes)})</span>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Key Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: "Total Files",
                value: String(stats?.totalFiles ?? 0),
                icon: Files,
                color: "var(--accent-files)",
                tint: "var(--accent-files-tint)",
              },
              {
                label: "Folders",
                value: String(stats?.totalFolders ?? 0),
                icon: FolderOpen,
                color: "var(--accent-folders)",
                tint: "var(--accent-folders-tint)",
              },
              {
                label: "Storage Used",
                value: formatBytes(used),
                icon: HardDrive,
                color: "var(--accent-storage)",
                tint: "var(--accent-storage-tint)",
              },
              {
                label: "Active Members",
                value: String(stats?.totalMembers ?? 1),
                icon: Users,
                color: "var(--accent-members)",
                tint: "var(--accent-members-tint)",
              },
            ].map((m) => (
              <div
                key={m.label}
                className="glass-card card-interactive rounded-2xl p-4 flex items-center gap-3.5"
              >
                <div
                  className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: m.tint, color: m.color }}
                >
                  <m.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-[var(--text-secondary)]">{m.label}</p>
                  <p className="text-xl font-bold text-[var(--text-main)] mt-0.5 tabular-nums">{m.value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Recently Modified Files */}
          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-[var(--text-main)]">Recently Uploaded Files</h2>
              <Link
                href="/files"
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                style={{ color: "var(--accent-files)" }}
              >
                View all files
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {data.recentFiles.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-8 text-center">
                <p className="text-sm font-medium text-[var(--text-main)]">No files uploaded yet</p>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Head to My Files to drag and drop your first campus document.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.recentFiles.map((file) => (
                  <div
                    key={file.id}
                    className="group surface-recessed rounded-xl hover:border-[var(--border-strong)] p-3.5 transition-all flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <FileTypeBadge fileType={file.file_type} fileName={file.original_name} />
                      <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => setPreviewFile(file)}
                          title="Preview"
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-files)] hover:bg-[var(--accent-files-tint)]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDownload(file)}
                          title="Download"
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-files)] hover:bg-[var(--accent-files-tint)]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <p
                        onClick={() => setPreviewFile(file)}
                        className="text-xs font-semibold text-[var(--text-main)] truncate cursor-pointer hover:underline"
                        title={file.original_name}
                      >
                        {file.original_name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                        {formatBytes(file.file_size)} · {formatRelativeTime(file.updated_at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Storage Analytics */}
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-main)]">
                  Current Retained Storage by Blob Creation Date
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Cumulative physical storage of currently retained blobs by creation date. Deleted and previously evicted blobs are not represented.
                </p>
              </div>
              <span className="text-xs font-mono text-[var(--text-muted)] shrink-0 tabular-nums">
                Quota: {formatBytes(limit)} · Available: {formatBytes(stats?.remainingStorage ?? 0)}
              </span>
            </div>

            {!data.storageHistory || data.storageHistory.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-8 text-center text-xs text-[var(--text-muted)]">
                No retained storage blobs yet. Current usage: {formatBytes(used)} of {formatBytes(limit)}.
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={data.storageHistory}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      axisLine={false}
                      tickLine={false}
                      unit=" MB"
                      domain={[0, Math.max(15, Math.ceil(limit / (1024 * 1024)))]}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-elevated)",
                        borderRadius: "12px",
                        border: "1px solid var(--border-strong)",
                        color: "var(--text-main)",
                        fontSize: "12px",
                      }}
                    />
                    <ReferenceLine
                      y={Number((limit / (1024 * 1024)).toFixed(2))}
                      stroke="var(--accent-members)"
                      strokeDasharray="4 4"
                      label={{ value: "15 MB Quota", position: "insideTopRight", fontSize: 10, fill: "var(--accent-members)" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="usedMb"
                      name="Used (MB)"
                      stroke="var(--accent-storage)"
                      fill="var(--accent-storage-tint)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Analytics Chart + Recent Activity */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 glass-card rounded-2xl p-5">
              <h2 className="text-sm font-bold text-[var(--text-main)] mb-4">
                Storage Distribution by Category
              </h2>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.breakdown.map((b) => ({
                      name: b.category,
                      mb: Number((b.bytes / (1024 * 1024)).toFixed(2)),
                      count: b.count,
                    }))}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} unit=" MB" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-elevated)",
                        borderRadius: "12px",
                        border: "1px solid var(--border-strong)",
                        color: "var(--text-main)",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="mb" radius={[8, 8, 0, 0]}>
                      {data.breakdown.map((entry) => (
                        <Cell
                          key={entry.category}
                          fill={SEGMENT_COLORS[entry.category] || "#4f46e5"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 glass-card rounded-2xl p-5 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-[var(--text-main)]">Recent Activity</h2>
                <Link
                  href="/activity"
                  className="text-xs font-semibold hover:underline"
                  style={{ color: "var(--accent-activity)" }}
                >
                  View log
                </Link>
              </div>

              {data.recentActivity.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-8 text-center">No activity recorded yet.</p>
              ) : (
                <div className="space-y-3 overflow-y-auto max-h-60 pr-1">
                  {data.recentActivity.map((log) => (
                    <div key={log.id} className="flex items-start gap-2.5 text-xs">
                      <div
                        className="h-6 w-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                        style={{
                          backgroundColor: "var(--accent-activity-tint)",
                          color: "var(--accent-activity)",
                        }}
                      >
                        <Clock className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-[var(--text-main)] capitalize">
                          {log.action.replace(/_/g, " ")}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {(log.metadata?.fileName as string) ||
                            (log.metadata?.folderName as string) ||
                            (log.metadata?.email as string) ||
                            log.resource_type}
                          {" · "}
                          {formatRelativeTime(log.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <FilePreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownload}
      />
    </AppShell>
  );
}
