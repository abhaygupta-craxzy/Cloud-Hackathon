"use client";

import { useEffect, useState } from "react";
import { Download, Loader2, X, ExternalLink, Lock, RefreshCw } from "lucide-react";
import type { VaultFile } from "@/types/database";
import { formatBytes } from "@/lib/utils";
import { FileTypeBadge } from "./file-icon";

export function FilePreviewModal({
  file,
  onClose,
  onDownload,
}: {
  file: VaultFile | null;
  onClose: () => void;
  onDownload: (file: VaultFile) => void;
}) {
  if (!file) return null;

  return (
    <FilePreviewModalInner
      key={file.id}
      file={file}
      onClose={onClose}
      onDownload={onDownload}
    />
  );
}

function FilePreviewModalInner({
  file,
  onClose,
  onDownload,
}: {
  file: VaultFile;
  onClose: () => void;
  onDownload: (file: VaultFile) => void;
}) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [trustedMimeType, setTrustedMimeType] = useState<string>(file.mime_type);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/files/${file.id}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data?.url) {
          setError(data?.error || "Unable to authorize private preview");
          setLoading(false);
          return;
        }
        setSignedUrl(data.url);
        if (data.file?.mime_type) {
          setTrustedMimeType(data.file.mime_type);
        }

        if (file.mime_type === "text/plain" || file.mime_type === "text/csv") {
          try {
            const textRes = await fetch(data.url);
            if (!textRes.ok) throw new Error("Expired or inaccessible URL");
            const txt = await textRes.text();
            if (!cancelled) setTextContent(txt.slice(0, 20000));
          } catch {
            if (!cancelled) setError("Preview URL expired or failed to load text content.");
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Failed to generate signed preview URL");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [file.id, file.mime_type, retryCount]);

  function handleRetry() {
    setLoading(true);
    setError(null);
    setSignedUrl(null);
    setTextContent(null);
    setRetryCount((c) => c + 1);
  }

  const isImage = trustedMimeType === "image/png" || trustedMimeType === "image/jpeg";
  const isPdf = trustedMimeType === "application/pdf";
  const isText = false;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="glass-elevated rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-recessed)]">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeBadge fileType={file.file_type} fileName={file.original_name} />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--text-main)] truncate">
                {file.original_name}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] flex items-center gap-2">
                <span className="tabular-nums">{formatBytes(file.file_size)}</span>
                <span>·</span>
                <span
                  className="inline-flex items-center gap-1 font-medium"
                  style={{ color: "var(--accent-security)" }}
                >
                  <Lock className="h-3 w-3" /> Signed Private URL
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onDownload(file)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-all"
              style={{ backgroundColor: "var(--accent-files)" }}
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
            <button
              onClick={onClose}
              className="rounded-xl p-2 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-secondary)] transition-colors"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto bg-[var(--bg-recessed)] p-4 flex items-center justify-center min-h-[380px]">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-[var(--text-secondary)]">
              <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--accent-files)" }} />
              <span className="text-xs font-medium">Authorizing private preview...</span>
            </div>
          ) : error ? (
            <div className="text-center space-y-3 max-w-sm">
              <p className="text-sm font-medium" style={{ color: "var(--accent-members)" }}>{error}</p>
              <button
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--bg-secondary)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh Signed URL
              </button>
            </div>
          ) : isImage && signedUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={signedUrl}
              alt={file.original_name}
              onError={() => setError("Signed preview URL expired or image failed to load.")}
              className="max-h-[70vh] max-w-full rounded-xl shadow-sm object-contain bg-[var(--bg-elevated)]"
            />
          ) : isPdf && signedUrl ? (
            <iframe
              src={signedUrl}
              title={file.original_name}
              className="w-full h-[70vh] rounded-xl border border-[var(--border-subtle)] bg-white"
            />
          ) : isText && textContent !== null ? (
            <pre className="w-full h-[65vh] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs font-mono text-[var(--text-main)] whitespace-pre-wrap">
              {textContent}
            </pre>
          ) : (
            <div className="glass-card rounded-2xl p-8 text-center max-w-sm space-y-3">
              <div className="flex justify-center">
                <FileTypeBadge fileType={file.file_type} fileName={file.original_name} size="lg" />
              </div>
              <h4 className="text-sm font-bold text-[var(--text-main)]">{file.original_name}</h4>
              <p className="text-xs text-[var(--text-secondary)]">
                Inline preview is not available for <span className="font-mono">{file.mime_type}</span>.
                Download the file securely using the button below.
              </p>
              <div className="pt-2 flex justify-center gap-2">
                <button
                  onClick={() => onDownload(file)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
                  style={{ backgroundColor: "var(--accent-files)" }}
                >
                  <Download className="h-3.5 w-3.5" />
                  Download File
                </button>
                {signedUrl && (
                  <a
                    href={signedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--bg-secondary)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
