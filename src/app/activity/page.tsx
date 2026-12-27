"use client";

import { useEffect, useState } from "react";
import { Activity, Loader2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { formatRelativeTime } from "@/lib/utils";
import type { ActivityLog } from "@/types/database";

export default function ActivityPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/activity?limit=75")
      .then((res) => (res.ok ? res.json() : { logs: [] }))
      .then((d) => {
        setLogs(d.logs ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">Activity Log</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Tenant-isolated audit trail for uploads, downloads, shares, restores, deletions, and member changes.
          </p>
        </div>

        <div className="glass-card rounded-2xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--accent-activity)" }} />
            </div>
          ) : logs.length === 0 ? (
            <div className="p-12 text-center text-xs text-[var(--text-muted)]">
              No activity recorded in this workspace yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-recessed)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-3 px-5">Action</th>
                    <th className="py-3 px-5">Actor</th>
                    <th className="py-3 px-5">Details</th>
                    <th className="py-3 px-5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[var(--bg-recessed)] transition-colors">
                      <td className="py-3 px-5">
                        <span className="inline-flex items-center gap-2 font-semibold text-[var(--text-main)] capitalize">
                          <span
                            className="h-6 w-6 rounded-lg flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: "var(--accent-activity-tint)",
                              color: "var(--accent-activity)",
                            }}
                          >
                            <Activity className="h-3.5 w-3.5" />
                          </span>
                          {log.action.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-[var(--text-secondary)]">
                        {log.actor?.full_name || log.actor?.email || "System"}
                      </td>
                      <td className="py-3 px-5 text-[var(--text-muted)] font-mono text-[11px]">
                        {(log.metadata?.fileName as string) ||
                          (log.metadata?.folderName as string) ||
                          (log.metadata?.email as string) ||
                          (log.metadata?.organizationName as string) ||
                          log.resource_type}
                      </td>
                      <td className="py-3 px-5 text-right text-[var(--text-muted)]">
                        {formatRelativeTime(log.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
