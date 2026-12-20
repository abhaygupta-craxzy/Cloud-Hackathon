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
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Activity Log</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Tenant-isolated audit trail for uploads, downloads, renames, deletions, and member changes.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            </div>
          ) : logs.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              No activity recorded in this workspace yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-5">Action</th>
                    <th className="py-3 px-5">Actor</th>
                    <th className="py-3 px-5">Details</th>
                    <th className="py-3 px-5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-5">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 capitalize">
                          <Activity className="h-3.5 w-3.5 text-indigo-600" />
                          {log.action.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-slate-700">
                        {log.actor?.full_name || log.actor?.email || "System"}
                      </td>
                      <td className="py-3 px-5 text-slate-500 font-mono text-[11px]">
                        {(log.metadata?.fileName as string) ||
                          (log.metadata?.folderName as string) ||
                          (log.metadata?.email as string) ||
                          (log.metadata?.organizationName as string) ||
                          log.resource_type}
                      </td>
                      <td className="py-3 px-5 text-right text-slate-500">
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

