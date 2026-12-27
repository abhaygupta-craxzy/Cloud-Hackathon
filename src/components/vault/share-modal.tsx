"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  Link2,
  Loader2,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import type { VaultFile } from "@/types/database";
import { SHARE_LINK_EXPIRY_MINUTES } from "@/config/system";
import { formatRelativeTime } from "@/lib/utils";
import { FileTypeBadge } from "./file-icon";
import { useToast } from "@/components/ui/toast";

interface ActiveShareLink {
  id: string;
  file_id: string;
  version_id: string | null;
  expires_at: string;
  access_count: number;
  created_at: string;
}

export function ShareModal({
  file,
  onClose,
}: {
  file: VaultFile | null;
  onClose: () => void;
}) {
  if (!file) return null;
  return <ShareModalInner key={file.id} file={file} onClose={onClose} />;
}

function ShareModalInner({
  file,
  onClose,
}: {
  file: VaultFile;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [links, setLinks] = useState<ActiveShareLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/files/${file.id}/share`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.ok && data?.shareLinks) {
          setLinks(data.shareLinks);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [file.id]);

  async function handleCreateLink() {
    setCreating(true);
    try {
      const res = await fetch(`/api/files/${file.id}/share`, {
        method: "POST",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.shareUrl) {
        toast({
          title: "Could not create share link",
          description: data?.error || "Failed to generate share link",
          type: "error",
        });
        return;
      }
      setGeneratedUrl(data.shareUrl);
      setCopied(false);
      if (data.shareLink) {
        setLinks((prev) => [
          { ...data.shareLink, access_count: 0 },
          ...prev,
        ]);
      }
      toast({
        title: "Share link created",
        description: `Expires automatically in ${SHARE_LINK_EXPIRY_MINUTES} minutes.`,
        type: "success",
      });
    } finally {
      setCreating(false);
    }
  }

  async function handleCopy() {
    if (!generatedUrl) return;
    await navigator.clipboard.writeText(generatedUrl);
    setCopied(true);
    toast({ title: "Share link copied to clipboard", type: "success" });
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleRevoke(shareId: string) {
    setRevokingId(shareId);
    try {
      const res = await fetch(`/api/files/${file.id}/share/${shareId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast({
          title: "Revoke failed",
          description: data?.error || "Could not revoke share link",
          type: "error",
        });
        return;
      }
      setLinks((prev) => prev.filter((l) => l.id !== shareId));
      setConfirmRevokeId(null);
      toast({ title: "Share link revoked", type: "info" });
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="glass-elevated rounded-2xl w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-recessed)]">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeBadge fileType={file.file_type} fileName={file.original_name} />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--text-main)] truncate flex items-center gap-1.5">
                <Share2 className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--accent-files)" }} />
                Share — {file.original_name}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 flex items-center gap-1">
                <Clock className="h-3 w-3" style={{ color: "var(--accent-folders)" }} />
                Links expire automatically after {SHARE_LINK_EXPIRY_MINUTES} minutes.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-secondary)] transition-colors"
            aria-label="Close share modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Create Button */}
          <button
            onClick={handleCreateLink}
            disabled={creating}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60 transition-all"
            style={{ backgroundColor: "var(--accent-files)" }}
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Link2 className="h-4 w-4" />
            )}
            Create {SHARE_LINK_EXPIRY_MINUTES}-Minute Share Link
          </button>

          {/* Newly Generated Link */}
          {generatedUrl && (
            <div
              className="rounded-xl border p-3.5 space-y-2"
              style={{
                backgroundColor: "var(--accent-security-tint)",
                borderColor: "var(--border-strong)",
              }}
            >
              <p className="text-xs font-semibold text-[var(--text-main)]">
                Temporary share link ready (copy now — raw token is shown once)
              </p>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={generatedUrl}
                  className="input-token flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-mono"
                />
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--bg-secondary)] shrink-0"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" style={{ color: "var(--accent-security)" }} />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          )}

          {/* Active Links */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              Active Share Links ({links.length})
            </h4>
            {loading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin" style={{ color: "var(--accent-files)" }} />
              </div>
            ) : links.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-3">
                No active share links for this file.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-recessed)] max-h-48 overflow-y-auto">
                {links.map((link) => (
                  <div
                    key={link.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--text-main)]">
                        Expires{" "}
                        {new Date(link.expires_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Created {formatRelativeTime(link.created_at)} ·{" "}
                        {link.access_count} download{link.access_count === 1 ? "" : "s"}
                      </p>
                    </div>

                    {confirmRevokeId === link.id ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => handleRevoke(link.id)}
                          disabled={revokingId === link.id}
                          className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
                          style={{ backgroundColor: "var(--accent-members)" }}
                        >
                          {revokingId === link.id ? "Revoking..." : "Confirm"}
                        </button>
                        <button
                          onClick={() => setConfirmRevokeId(null)}
                          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmRevokeId(link.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2.5 py-1 text-[11px] font-semibold shrink-0"
                        style={{
                          backgroundColor: "var(--accent-members-tint)",
                          color: "var(--accent-members)",
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
