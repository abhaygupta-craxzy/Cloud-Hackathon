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

  const isImage = file.mime_type.startsWith("image/");
  const isPdf = file.mime_type === "application/pdf";
  const isText = file.mime_type === "text/plain" || file.mime_type === "text/csv";

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeBadge fileType={file.file_type} fileName={file.original_name} />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                {file.original_name}
              </h3>
              <p className="text-xs text-slate-500 flex items-center gap-2">
                <span>{formatBytes(file.file_size)}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <Lock className="h-3 w-3" /> Signed Private URL
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onDownload(file)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
            <button
              onClick={onClose}
              className="rounded-xl p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
              aria-label="Close preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto bg-slate-100/70 p-4 flex items-center justify-center min-h-[380px]">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              <span className="text-xs font-medium">Authorizing private preview...</span>
            </div>
          ) : error ? (
            <div className="text-center space-y-3 max-w-sm">
              <p className="text-sm text-rose-600 font-medium">{error}</p>
              <button
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
              className="max-h-[70vh] max-w-full rounded-xl shadow-sm object-contain bg-white"
            />
          ) : isPdf && signedUrl ? (
            <iframe
              src={signedUrl}
              title={file.original_name}
              className="w-full h-[70vh] rounded-xl border border-slate-200 bg-white"
            />
          ) : isText && textContent !== null ? (
            <pre className="w-full h-[65vh] overflow-auto rounded-xl border border-slate-200 bg-white p-4 text-xs font-mono text-slate-800 whitespace-pre-wrap">
              {textContent}
            </pre>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center max-w-sm space-y-3 shadow-xs">
              <div className="flex justify-center">
                <FileTypeBadge fileType={file.file_type} fileName={file.original_name} size="lg" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">{file.original_name}</h4>
              <p className="text-xs text-slate-500">
                Inline preview is not available for <span className="font-mono">{file.mime_type}</span>.
                Download the file securely using the button below.
              </p>
              <div className="pt-2 flex justify-center gap-2">
                <button
                  onClick={() => onDownload(file)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download File
                </button>
                {signedUrl && (
                  <a
                    href={signedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
