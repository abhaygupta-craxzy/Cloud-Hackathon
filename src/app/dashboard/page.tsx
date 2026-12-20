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
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { AppShell } from "@/components/layout/app-shell";
import { FileTypeBadge } from "@/components/vault/file-icon";
import { FilePreviewModal } from "@/components/vault/preview-modal";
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
  };
  breakdown: { category: string; bytes: number; count: number }[];
  recentFiles: VaultFile[];
  recentActivity: ActivityLog[];
}

const SEGMENT_COLORS: Record<string, string> = {
  Documents: "#3b82f6",
  Images: "#8b5cf6",
  Spreadsheets: "#10b981",
  Presentations: "#f59e0b",
  Archives: "#ec4899",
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
  const limit = stats?.storageLimit ?? 524288000;

  return (
    <AppShell storageUsed={used} storageLimit={limit}>
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">Unable to load workspace metrics.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                  {data.tenant.name}
                </h1>
                <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Active Vault
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-0.5">
                Isolated multi-tenant workspace · {data.tenant.organization_type}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                href="/folders"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Browse Folders
              </Link>
              <Link
                href="/files"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors shadow-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Files
              </Link>
            </div>
          </div>

          {/* Segmented Storage Bar (Mangy Cloud style) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Storage Quota Breakdown</h2>
              <span className="text-xs font-mono text-slate-600">
                {formatBytes(used)} of {formatBytes(limit)} Used ({formatBytes(stats?.remainingStorage ?? 0)} free)
              </span>
            </div>

            <div className="h-4 w-full rounded-xl bg-slate-100 overflow-hidden flex gap-0.5 p-0.5">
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

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
              {data.breakdown.map((seg) => (
                <div key={seg.category} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: SEGMENT_COLORS[seg.category] || "#64748b" }}
                  />
                  <span className="font-medium text-slate-700">{seg.category}</span>
                  <span className="text-slate-400">({formatBytes(seg.bytes)})</span>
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
                color: "text-blue-600 bg-blue-50",
              },
              {
                label: "Folders",
                value: String(stats?.totalFolders ?? 0),
                icon: FolderOpen,
                color: "text-indigo-600 bg-indigo-50",
              },
              {
                label: "Storage Used",
                value: formatBytes(used),
                icon: HardDrive,
                color: "text-violet-600 bg-violet-50",
              },
              {
                label: "Active Members",
                value: String(stats?.totalMembers ?? 1),
                icon: Users,
                color: "text-emerald-600 bg-emerald-50",
              },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center gap-3.5"
              >
                <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${m.color}`}>
                  <m.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">{m.label}</p>
                  <p className="text-xl font-bold text-slate-900 mt-0.5">{m.value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Recently Modified Files */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900">Recently Uploaded Files</h2>
              <Link
                href="/files"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View all files
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {data.recentFiles.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                <p className="text-sm font-medium text-slate-600">No files uploaded yet</p>
                <p className="text-xs text-slate-400 mt-1">
                  Head to My Files to drag and drop your first campus document.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.recentFiles.map((file) => (
                  <div
                    key={file.id}
                    className="group rounded-xl border border-slate-200/90 bg-[#F8F9FB] hover:bg-white hover:border-indigo-200 p-3.5 transition-all flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <FileTypeBadge fileType={file.file_type} fileName={file.original_name} />
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => setPreviewFile(file)}
                          title="Preview"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDownload(file)}
                          title="Download"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <p
                        onClick={() => setPreviewFile(file)}
                        className="text-xs font-semibold text-slate-900 truncate cursor-pointer hover:text-indigo-600"
                        title={file.original_name}
                      >
                        {file.original_name}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatBytes(file.file_size)} · {formatRelativeTime(file.updated_at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Analytics Chart + Recent Activity */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-4">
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
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} unit=" MB" />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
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

            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-slate-900">Recent Activity</h2>
                <Link
                  href="/activity"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  View log
                </Link>
              </div>

              {data.recentActivity.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No activity recorded yet.</p>
              ) : (
                <div className="space-y-3 overflow-y-auto max-h-60 pr-1">
                  {data.recentActivity.map((log) => (
                    <div key={log.id} className="flex items-start gap-2.5 text-xs">
                      <div className="h-6 w-6 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 mt-0.5">
                        <Clock className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-800 capitalize">
                          {log.action.replace(/_/g, " ")}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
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

