"use client";

import { useCallback, useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Upload,
  FolderPlus,
  Search,
  LayoutGrid,
  List as ListIcon,
  Eye,
  Download,
  Pencil,
  Trash2,
  Folder as FolderIcon,
  FolderInput,
  ChevronRight,
  Home,
  Loader2,
  CloudUpload,
  CheckCircle2,
  History,
  Share2,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { FileTypeBadge } from "@/components/vault/file-icon";
import { FilePreviewModal } from "@/components/vault/preview-modal";
import { VersionHistoryModal } from "@/components/vault/version-history-modal";
import { ShareModal } from "@/components/vault/share-modal";
import { TENANT_QUOTA_BYTES } from "@/config/system";
import { formatBytes, formatRelativeTime } from "@/lib/utils";
import type { Folder, VaultFile } from "@/types/database";
import { useToast } from "@/components/ui/toast";

function FilesVaultContent() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") || "";
  const initialFolder = searchParams.get("folderId") || "";

  const { toast } = useToast();

  const [files, setFiles] = useState<VaultFile[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string>(initialFolder);
  const [search, setSearch] = useState(initialSearch);
  const [typeFilter, setTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("created_at");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    fileName: string;
    loaded: number;
    total: number;
    percent: number;
    index: number;
    count: number;
    stage: "uploading" | "finalizing" | "completed";
  } | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [previewFile, setPreviewFile] = useState<VaultFile | null>(null);
  const [historyFile, setHistoryFile] = useState<VaultFile | null>(null);
  const [shareFile, setShareFile] = useState<VaultFile | null>(null);
  const [renamingFile, setRenamingFile] = useState<VaultFile | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [movingFile, setMovingFile] = useState<VaultFile | null>(null);
  const [moveTargetFolderId, setMoveTargetFolderId] = useState<string>("");
  const [moving, setMoving] = useState(false);
  const [deletingFile, setDeletingFile] = useState<VaultFile | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [storageStats, setStorageStats] = useState({ used: 0, limit: TENANT_QUOTA_BYTES });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const fileParams = new URLSearchParams();
      if (currentFolderId) fileParams.set("folderId", currentFolderId);
      if (search.trim()) fileParams.set("search", search.trim());
      if (typeFilter !== "all") fileParams.set("type", typeFilter);
      fileParams.set("sortBy", sortBy);
      fileParams.set("sortDir", sortBy === "original_name" ? "asc" : "desc");

      const [filesRes, foldersRes, dashRes] = await Promise.all([
        fetch(`/api/files?${fileParams.toString()}`),
        fetch("/api/folders"),
        fetch("/api/dashboard"),
      ]);

      const filesJson = filesRes.ok ? await filesRes.json() : { files: [] };
      const foldersJson = foldersRes.ok ? await foldersRes.json() : { folders: [] };
      const dashJson = dashRes.ok ? await dashRes.json() : null;

      setFiles(filesJson.files ?? []);
      setFolders(foldersJson.folders ?? []);
      if (dashJson?.stats) {
        setStorageStats({
          used: dashJson.stats.storageUsed,
          limit: dashJson.stats.storageLimit,
        });
      }
    } finally {
      setLoading(false);
    }
  }, [currentFolderId, search, typeFilter, sortBy]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  function uploadSingleFileWithProgress(
    file: File,
    folderId: string,
    onProgress: (loaded: number, total: number, stage: "uploading" | "finalizing") => void
  ): Promise<{ ok: boolean; payload: Record<string, unknown> }> {
    return new Promise((resolve) => {
      const formData = new FormData();
      formData.append("file", file);
      if (folderId) formData.append("folderId", folderId);

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/files");

      xhr.upload.onprogress = (event) => {
        const total = event.lengthComputable && event.total > 0 ? event.total : file.size;
        const loaded = Math.min(event.loaded, total);
        onProgress(loaded, total, loaded >= total ? "finalizing" : "uploading");
      };

      xhr.upload.onload = () => {
        onProgress(file.size, file.size, "finalizing");
      };

      xhr.onload = () => {
        let payload: Record<string, unknown> = {};
        try {
          payload = xhr.responseText ? (JSON.parse(xhr.responseText) as Record<string, unknown>) : {};
        } catch {
          payload = { error: `Server returned status ${xhr.status}` };
        }
        resolve({ ok: xhr.status >= 200 && xhr.status < 300, payload });
      };

      xhr.onerror = () => {
        resolve({ ok: false, payload: { error: "Network error during upload" } });
      };

      xhr.onabort = () => {
        resolve({ ok: false, payload: { error: "Upload cancelled" } });
      };

      xhr.send(formData);
    });
  }

  async function uploadFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || uploading) return;
    const filesToUpload = Array.from(fileList);
    setUploading(true);

    let successCount = 0;
    let deduplicatedCount = 0;
    let logicalTotal = 0;
    let physicalTotal = 0;

    try {
      for (let idx = 0; idx < filesToUpload.length; idx++) {
        const file = filesToUpload[idx];
        setUploadProgress({
          fileName: file.name,
          loaded: 0,
          total: file.size,
          percent: 0,
          index: idx + 1,
          count: filesToUpload.length,
          stage: "uploading",
        });

        const { ok, payload } = await uploadSingleFileWithProgress(
          file,
          currentFolderId,
          (loaded, total, stage) => {
            const rawPct = total > 0 ? Math.round((loaded / total) * 100) : 0;
            const percent = stage === "finalizing" ? Math.min(95, Math.max(rawPct, 90)) : Math.min(92, rawPct);
            setUploadProgress({
              fileName: file.name,
              loaded,
              total,
              percent,
              index: idx + 1,
              count: filesToUpload.length,
              stage,
            });
          }
        );

        if (!ok) {
          toast({
            title: `Upload failed: ${file.name}`,
            description: String(payload.error || "Could not upload file"),
            type: "error",
          });
        } else {
          successCount += 1;
          if (payload.deduplicated) deduplicatedCount += 1;
          logicalTotal += Number(payload.logicalBytes ?? file.size);
          physicalTotal += Number(
            payload.physicalBytesAdded ?? (payload.deduplicated ? 0 : file.size)
          );
          setUploadProgress({
            fileName: file.name,
            loaded: file.size,
            total: file.size,
            percent: 100,
            index: idx + 1,
            count: filesToUpload.length,
            stage: "completed",
          });
        }
      }

      if (successCount > 0) {
        const saved = Math.max(0, logicalTotal - physicalTotal);
        const description =
          deduplicatedCount > 0
            ? `${deduplicatedCount} deduplicated (0 B extra physical storage for identical content; saved ${formatBytes(saved)}).`
            : `Added ${formatBytes(physicalTotal)} to your private tenant vault.`;
        toast({
          title: `${successCount} file${successCount > 1 ? "s" : ""} uploaded`,
          description,
          type: "success",
        });
        await loadData();
      }
    } finally {
      setUploading(false);
      setTimeout(() => {
        setUploadProgress(null);
      }, 1800);
    }
  }

  async function handleDownload(file: VaultFile) {
    const res = await fetch(`/api/files/${file.id}?download=1`);
    const payload = await res.json();
    if (!res.ok || !payload.url) {
      toast({ title: "Download failed", description: payload.error, type: "error" });
      return;
    }
    window.open(payload.url, "_blank", "noopener,noreferrer");
  }

  async function handleRenameSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!renamingFile || !renameValue.trim()) return;

    const res = await fetch(`/api/files/${renamingFile.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ original_name: renameValue.trim() }),
    });
    const payload = await res.json();
    if (!res.ok) {
      toast({ title: "Rename failed", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "File renamed", type: "success" });
    setRenamingFile(null);
    loadData();
  }

  async function handleMoveSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!movingFile) return;
    setMoving(true);
    const res = await fetch(`/api/files/${movingFile.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folder_id: moveTargetFolderId || null }),
    });
    const payload = await res.json();
    setMoving(false);
    if (!res.ok) {
      toast({ title: "Move failed", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "File moved", type: "success" });
    setMovingFile(null);
    loadData();
  }

  async function handleConfirmDelete() {
    if (!deletingFile) return;
    setDeleting(true);
    const res = await fetch(`/api/files/${deletingFile.id}`, { method: "DELETE" });
    const payload = await res.json();
    setDeleting(false);
    if (!res.ok) {
      toast({ title: "Delete failed", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "File deleted", type: "info" });
    setDeletingFile(null);
    loadData();
  }

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const res = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newFolderName.trim(),
        parent_folder_id: currentFolderId || null,
      }),
    });
    const payload = await res.json();
    if (!res.ok) {
      toast({ title: "Folder creation failed", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "Folder created", type: "success" });
    setNewFolderName("");
    setNewFolderOpen(false);
    loadData();
  }

  const visibleSubfolders = folders.filter((f) =>
    currentFolderId ? f.parent_folder_id === currentFolderId : f.parent_folder_id === null
  );

  const breadcrumbs: Folder[] = [];
  let cursor = folders.find((f) => f.id === currentFolderId);
  while (cursor) {
    breadcrumbs.unshift(cursor);
    cursor = cursor.parent_folder_id
      ? folders.find((f) => f.id === cursor?.parent_folder_id)
      : undefined;
  }

  return (
    <AppShell storageUsed={storageStats.used} storageLimit={storageStats.limit}>
      <div className="space-y-5">
        {/* Header & Primary Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">My Files</h1>
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] mt-1 flex-wrap">
              <button
                onClick={() => setCurrentFolderId("")}
                className="inline-flex items-center gap-1 hover:underline font-medium"
              >
                <Home className="h-3.5 w-3.5" style={{ color: "var(--accent-files)" }} />
                Vault Root
              </button>
              {breadcrumbs.map((bc) => (
                <span key={bc.id} className="inline-flex items-center gap-1.5">
                  <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <button
                    onClick={() => setCurrentFolderId(bc.id)}
                    className="hover:underline font-medium text-[var(--text-main)]"
                  >
                    {bc.name}
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setNewFolderOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--glass-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-main)] hover:bg-[var(--bg-recessed)] transition-colors"
            >
              <FolderPlus className="h-3.5 w-3.5" style={{ color: "var(--accent-folders)" }} />
              New Folder
            </button>
            <label
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-all shadow-xs ${
                uploading ? "opacity-80 cursor-not-allowed" : "cursor-pointer hover:opacity-95"
              }`}
              style={{ backgroundColor: "var(--accent-files)" }}
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>
                {uploading && uploadProgress
                  ? `Uploading ${uploadProgress.percent}%`
                  : uploading
                  ? "Uploading..."
                  : "Upload File"}
              </span>
              <input
                type="file"
                multiple
                disabled={uploading}
                accept=".pdf,.png,.jpg,.jpeg,.docx"
                className="hidden"
                onChange={(e) => {
                  uploadFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </div>

        {/* Drag & Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (!uploading) uploadFiles(e.dataTransfer.files);
          }}
          style={
            dragActive
              ? {
                  borderColor: "var(--accent-files)",
                  backgroundColor: "var(--accent-files-tint)",
                }
              : undefined
          }
          className="glass-card rounded-2xl border-2 border-dashed border-[var(--border-strong)] p-5 text-center transition-all"
        >
          {uploadProgress ? (
            <div className="max-w-xl mx-auto space-y-2.5 text-left">
              <div className="flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {uploadProgress.stage === "completed" ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0"
                      style={{ color: "var(--accent-security)" }}
                    />
                  ) : (
                    <Loader2
                      className="h-4 w-4 animate-spin shrink-0"
                      style={{ color: "var(--accent-files)" }}
                    />
                  )}
                  <span className="font-semibold text-[var(--text-main)] truncate">
                    {uploadProgress.stage === "completed"
                      ? `Completed: ${uploadProgress.fileName}`
                      : uploadProgress.stage === "finalizing"
                      ? `Finalizing in vault: ${uploadProgress.fileName}`
                      : `Uploading: ${uploadProgress.fileName}`}
                  </span>
                  {uploadProgress.count > 1 && (
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0 tabular-nums">
                      ({uploadProgress.index}/{uploadProgress.count})
                    </span>
                  )}
                </div>
                <span className="font-mono text-[11px] font-semibold text-[var(--text-main)] shrink-0 tabular-nums">
                  {uploadProgress.percent}%
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-[var(--bg-recessed)] border border-[var(--border-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${uploadProgress.percent}%`,
                    backgroundColor:
                      uploadProgress.stage === "completed"
                        ? "var(--accent-security)"
                        : "var(--accent-files)",
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] tabular-nums">
                <span>
                  {formatBytes(uploadProgress.loaded)} of {formatBytes(uploadProgress.total)} uploaded
                </span>
                <span>
                  {uploadProgress.stage === "completed"
                    ? "Done"
                    : `${formatBytes(Math.max(0, uploadProgress.total - uploadProgress.loaded))} remaining`}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 text-xs text-[var(--text-secondary)]">
              <CloudUpload
                className="h-5 w-5"
                style={{ color: dragActive ? "var(--accent-files)" : "var(--text-muted)" }}
              />
              <span>
                Drag &amp; drop files here to upload to{" "}
                <strong className="text-[var(--text-main)]">
                  {breadcrumbs.at(-1)?.name || "Vault Root"}
                </strong>{" "}
                (PDF, PNG, JPG, DOCX · max 15 MB tenant quota)
              </span>
            </div>
          )}
        </div>

        {/* Subfolders in current view */}
        {visibleSubfolders.length > 0 && (
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
              Folders
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {visibleSubfolders.map((folder) => (
                <button
                  key={folder.id}
                  onClick={() => setCurrentFolderId(folder.id)}
                  className="glass-card flex items-center gap-3 rounded-xl p-3 text-left hover:border-[var(--border-strong)] transition-all"
                >
                  <div
                    className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: "var(--accent-folders-tint)",
                      color: "var(--accent-folders)",
                    }}
                  >
                    <FolderIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-main)] truncate">
                      {folder.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">Open folder</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Filter, Search & View Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files by name..."
              className="input-token w-full rounded-xl pl-10 pr-3.5 py-2 text-xs"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="input-token rounded-xl px-3 py-2 text-xs font-medium"
            >
              <option value="all">All Types</option>
              <option value="document">Documents</option>
              <option value="image">Images</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="input-token rounded-xl px-3 py-2 text-xs font-medium"
            >
              <option value="created_at">Newest First</option>
              <option value="original_name">Name (A–Z)</option>
              <option value="file_size">File Size</option>
            </select>

            <div className="flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-recessed)] p-0.5">
              <button
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === "list"
                    ? "bg-[var(--bg-elevated)] text-[var(--text-main)] shadow-xs"
                    : "text-[var(--text-muted)]"
                }`}
                title="List view"
              >
                <ListIcon className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === "grid"
                    ? "bg-[var(--bg-elevated)] text-[var(--text-main)] shadow-xs"
                    : "text-[var(--text-muted)]"
                }`}
                title="Grid view"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* File Table or Grid */}
        {loading ? (
          <div className="glass-card rounded-2xl flex items-center justify-center h-48">
            <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--accent-files)" }} />
          </div>
        ) : files.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center">
            <p className="text-sm font-semibold text-[var(--text-main)]">No files found</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Upload a file above or adjust your search/filter criteria.
            </p>
          </div>
        ) : viewMode === "list" ? (
          <div className="glass-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-recessed)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-3 px-4">File Name</th>
                    <th className="py-3 px-4">Size</th>
                    <th className="py-3 px-4 hidden sm:table-cell">Uploaded</th>
                    <th className="py-3 px-4 hidden md:table-cell">Owner</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                  {files.map((file) => (
                    <tr key={file.id} className="hover:bg-[var(--bg-recessed)] transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileTypeBadge fileType={file.file_type} fileName={file.original_name} />
                          <button
                            onClick={() => setPreviewFile(file)}
                            className="font-semibold text-[var(--text-main)] hover:underline truncate max-w-[200px] sm:max-w-xs text-left"
                          >
                            {file.original_name}
                          </button>
                          {(file.version_count ?? 1) > 1 && (
                            <span
                              className="rounded-md px-1.5 py-0.5 text-[10px] font-mono font-semibold shrink-0"
                              style={{
                                backgroundColor: "var(--accent-files-tint)",
                                color: "var(--accent-files)",
                              }}
                            >
                              {file.version_count}v
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[var(--text-secondary)] font-mono tabular-nums">
                        {formatBytes(file.file_size)}
                      </td>
                      <td className="py-3 px-4 text-[var(--text-muted)] hidden sm:table-cell">
                        {formatRelativeTime(file.created_at)}
                      </td>
                      <td className="py-3 px-4 text-[var(--text-secondary)] hidden md:table-cell">
                        {file.uploader?.full_name || "Member"}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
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
                          <button
                            onClick={() => setShareFile(file)}
                            title="Share link"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-dashboard)] hover:bg-[var(--accent-dashboard-tint)]"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setHistoryFile(file)}
                            title="Version History"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-files)] hover:bg-[var(--accent-files-tint)]"
                          >
                            <History className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setRenamingFile(file);
                              setRenameValue(file.original_name);
                            }}
                            title="Rename"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-secondary)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setMovingFile(file);
                              setMoveTargetFolderId(file.folder_id || "");
                            }}
                            title="Move to folder"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-folders)] hover:bg-[var(--accent-folders-tint)]"
                          >
                            <FolderInput className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setDeletingFile(file)}
                            title="Delete"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-members)] hover:bg-[var(--accent-members-tint)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {files.map((file) => (
              <div
                key={file.id}
                className="glass-card rounded-2xl p-4 flex flex-col justify-between gap-4 hover:border-[var(--border-strong)] transition-all"
              >
                <div className="flex items-start justify-between">
                  <FileTypeBadge fileType={file.file_type} fileName={file.original_name} size="lg" />
                  <div className="flex items-center gap-0.5">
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
                    <button
                      onClick={() => setShareFile(file)}
                      title="Share link"
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-dashboard)] hover:bg-[var(--accent-dashboard-tint)]"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setHistoryFile(file)}
                      title="Version History"
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-files)] hover:bg-[var(--accent-files-tint)]"
                    >
                      <History className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setMovingFile(file);
                        setMoveTargetFolderId(file.folder_id || "");
                      }}
                      title="Move to folder"
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-folders)] hover:bg-[var(--accent-folders-tint)]"
                    >
                      <FolderInput className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setDeletingFile(file)}
                      title="Delete"
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-members)] hover:bg-[var(--accent-members-tint)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div>
                  <button
                    onClick={() => setPreviewFile(file)}
                    className="text-xs font-bold text-[var(--text-main)] hover:underline truncate block w-full text-left"
                  >
                    {file.original_name}
                  </button>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
                    {formatBytes(file.file_size)} · {formatRelativeTime(file.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      <FilePreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownload}
      />

      {/* Version History Modal */}
      <VersionHistoryModal
        file={historyFile}
        onClose={() => setHistoryFile(null)}
        onRestored={() => void loadData()}
      />

      {/* Share Link Modal */}
      <ShareModal
        file={shareFile}
        onClose={() => setShareFile(null)}
      />

      {/* Rename Modal */}
      {renamingFile && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="glass-elevated rounded-2xl p-6 w-full max-w-md space-y-4"
          >
            <h3 className="text-base font-bold text-[var(--text-main)]">Rename File</h3>
            <input
              autoFocus
              type="text"
              required
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingFile(null)}
                className="rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: "var(--accent-files)" }}
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move File Modal */}
      {movingFile && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleMoveSubmit}
            className="glass-elevated rounded-2xl p-6 w-full max-w-md space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-[var(--text-main)]">Move File</h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
                Select destination for {movingFile.original_name}
              </p>
            </div>
            <select
              value={moveTargetFolderId}
              onChange={(e) => setMoveTargetFolderId(e.target.value)}
              className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm"
            >
              <option value="">Vault Root (No Folder)</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMovingFile(null)}
                className="rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={moving}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: "var(--accent-files)" }}
              >
                {moving ? "Moving..." : "Move File"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete File Confirmation Modal */}
      {deletingFile && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-elevated rounded-2xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-[var(--text-main)]">Delete File</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Delete <strong className="text-[var(--text-main)]">{deletingFile.original_name}</strong> and its retained versions? Unreferenced storage space will be freed immediately.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingFile(null)}
                className="rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: "var(--accent-members)" }}
              >
                {deleting ? "Deleting..." : "Delete File"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Folder Modal */}
      {newFolderOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateFolder}
            className="glass-elevated rounded-2xl p-6 w-full max-w-md space-y-4"
          >
            <h3 className="text-base font-bold text-[var(--text-main)]">Create Folder</h3>
            <input
              autoFocus
              type="text"
              required
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="e.g. Semester 4 Notes"
              className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: "var(--accent-folders)" }}
              >
                Create Folder
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}

export default function FilesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen atmospheric-canvas" />}>
      <FilesVaultContent />
    </Suspense>
  );
}
