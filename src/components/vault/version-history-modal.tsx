"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Clock,
  Download,
  History,
  Loader2,
  RotateCcw,
  X,
  CheckCircle2,
} from "lucide-react";
import type { VaultFile } from "@/types/database";
import { formatBytes, formatRelativeTime } from "@/lib/utils";
import { FileTypeBadge } from "./file-icon";
import { useToast } from "@/components/ui/toast";

interface FileVersionRow {
  id: string;
  file_id: string;
  version_number: number;
  original_name: string;
  mime_type: string;
  file_size: number;
  uploaded_by: string | null;
  restored_from_version_id: string | null;
  created_at: string;
  uploader?: {
    full_name: string;
    email: string;
  } | null;
}

export function VersionHistoryModal({
  file,
  onClose,
  onRestored,
}: {
  file: VaultFile | null;
  onClose: () => void;
  onRestored: () => void;
}) {
  if (!file) return null;

  return (
    <VersionHistoryModalInner
      key={file.id}
      file={file}
      onClose={onClose}
      onRestored={onRestored}
    />
  );
}

function VersionHistoryModalInner({
  file,
  onClose,
  onRestored,
}: {
  file: VaultFile;
  onClose: () => void;
  onRestored: () => void;
}) {
  const { toast } = useToast();
  const [versions, setVersions] = useState<FileVersionRow[]>([]);
  const [currentVersionId, setCurrentVersionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmVersionId, setConfirmVersionId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const loadVersions = useCallback(async (fileId: string) => {
    try {
      const res = await fetch(`/api/files/${fileId}/versions`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setError(data?.error || "Failed to load version history");
        setVersions([]);
      } else {
        setVersions(data.versions ?? []);
        setCurrentVersionId(data.file?.current_version_id ?? null);
      }
    } catch {
      setError("Network error while loading version history");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/files/${file.id}/versions`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data) {
          setError(data?.error || "Failed to load version history");
          setVersions([]);
        } else {
          setVersions(data.versions ?? []);
          setCurrentVersionId(data.file?.current_version_id ?? null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Network error while loading version history");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [file.id]);

  async function handleDownloadVersion(version: FileVersionRow) {
    if (!file) return;
    const res = await fetch(
      `/api/files/${file.id}/versions/${version.id}?download=1`
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.url) {
      toast({
        title: "Download failed",
        description: data?.error || "Could not generate signed URL",
        type: "error",
      });
      return;
    }
    window.open(data.url, "_blank", "noopener,noreferrer");
  }

  async function handleRestoreVersion(version: FileVersionRow) {
    if (!file) return;
    setRestoringId(version.id);
    try {
      const res = await fetch(`/api/files/${file.id}/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId: version.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast({
          title: "Restore failed",
          description: data?.error || "Could not restore version",
          type: "error",
        });
        return;
      }
      toast({
        title: `Restored v${version.version_number} as v${data.versionNumber}`,
        description: "File updated while preserving version history (max 3 retained).",
        type: "success",
      });
      setConfirmVersionId(null);
      await loadVersions(file.id);
      onRestored();
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="glass-elevated rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-recessed)]">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeBadge fileType={file.file_type} fileName={file.original_name} />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--text-main)] truncate flex items-center gap-1.5">
                <History className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--accent-files)" }} />
                Version History — {file.original_name}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Up to 3 latest versions are retained automatically.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-secondary)] transition-colors"
            aria-label="Close version history"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2 text-[var(--text-secondary)]">
              <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--accent-files)" }} />
              <span className="text-xs font-medium">Loading version history...</span>
            </div>
          ) : error ? (
            <div
              className="rounded-xl border p-4 text-xs font-medium"
              style={{
                backgroundColor: "var(--accent-members-tint)",
                borderColor: "var(--border-strong)",
                color: "var(--accent-members)",
              }}
            >
              {error}
            </div>
          ) : versions.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              No versions recorded for this file yet.
            </div>
          ) : (
            versions.map((ver, idx) => {
              const isCurrent = ver.id === currentVersionId || idx === 0;
              const isConfirming = confirmVersionId === ver.id;
              const isRestoring = restoringId === ver.id;

              return (
                <div
                  key={ver.id}
                  className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                  style={
                    isCurrent
                      ? {
                          backgroundColor: "var(--accent-files-tint)",
                          borderColor: "var(--border-strong)",
                        }
                      : {
                          backgroundColor: "var(--bg-recessed)",
                          borderColor: "var(--border-subtle)",
                        }
                  }
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center rounded-md bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-2 py-0.5 text-[11px] font-mono font-bold text-[var(--text-main)]">
                        v{ver.version_number}
                      </span>
                      {isCurrent && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: "var(--accent-security-tint)",
                            color: "var(--accent-security)",
                          }}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Current
                        </span>
                      )}
                      {ver.restored_from_version_id && (
                        <span
                          className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
                          style={{
                            backgroundColor: "var(--accent-folders-tint)",
                            color: "var(--accent-folders)",
                          }}
                        >
                          Restored
                        </span>
                      )}
                      <span className="text-xs font-mono text-[var(--text-secondary)] tabular-nums">
                        {formatBytes(ver.file_size)}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5 flex-wrap">
                      <span>{ver.uploader?.full_name || ver.uploader?.email || "Member"}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                        <Clock className="h-3 w-3" />
                        {formatRelativeTime(ver.created_at)}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleDownloadVersion(ver)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--bg-secondary)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>

                    {!isCurrent &&
                      (isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleRestoreVersion(ver)}
                            disabled={isRestoring}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                            style={{ backgroundColor: "var(--accent-files)" }}
                          >
                            {isRestoring ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3.5 w-3.5" />
                            )}
                            Confirm
                          </button>
                          <button
                            onClick={() => setConfirmVersionId(null)}
                            disabled={isRestoring}
                            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmVersionId(ver.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-semibold transition-colors"
                          style={{
                            backgroundColor: "var(--accent-files-tint)",
                            color: "var(--accent-files)",
                          }}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore
                        </button>
                      ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
