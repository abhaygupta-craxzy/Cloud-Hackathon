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
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { FileTypeBadge } from "@/components/vault/file-icon";
import { FilePreviewModal } from "@/components/vault/preview-modal";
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
  const [dragActive, setDragActive] = useState(false);

  const [previewFile, setPreviewFile] = useState<VaultFile | null>(null);
  const [renamingFile, setRenamingFile] = useState<VaultFile | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [movingFile, setMovingFile] = useState<VaultFile | null>(null);
  const [moveTargetFolderId, setMoveTargetFolderId] = useState<string>("");
  const [moving, setMoving] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [storageStats, setStorageStats] = useState({ used: 0, limit: 524288000 });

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

  async function uploadFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    let successCount = 0;

    for (const file of Array.from(fileList)) {
      const formData = new FormData();
      formData.append("file", file);
      if (currentFolderId) formData.append("folderId", currentFolderId);

      const res = await fetch("/api/files", {
        method: "POST",
        body: formData,
      });
      const payload = await res.json();
      if (!res.ok) {
        toast({
          title: `Upload failed: ${file.name}`,
          description: payload.error || "Could not upload file",
          type: "error",
        });
      } else {
        successCount += 1;
      }
    }

    setUploading(false);
    if (successCount > 0) {
      toast({
        title: `${successCount} file${successCount > 1 ? "s" : ""} uploaded`,
        description: "Stored securely in private tenant vault.",
        type: "success",
      });
      loadData();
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

  async function handleDelete(file: VaultFile) {
    if (!confirm(`Delete "${file.original_name}" permanently from cloud storage?`)) return;
    const res = await fetch(`/api/files/${file.id}`, { method: "DELETE" });
    const payload = await res.json();
    if (!res.ok) {
      toast({ title: "Delete failed", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "File deleted", type: "info" });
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

  // Build breadcrumb path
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
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">My Files</h1>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1 flex-wrap">
              <button
                onClick={() => setCurrentFolderId("")}
                className="inline-flex items-center gap-1 hover:text-indigo-600 font-medium"
              >
                <Home className="h-3.5 w-3.5" />
                Vault Root
              </button>
              {breadcrumbs.map((bc) => (
                <span key={bc.id} className="inline-flex items-center gap-1.5">
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  <button
                    onClick={() => setCurrentFolderId(bc.id)}
                    className="hover:text-indigo-600 font-medium text-slate-700"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              New Folder
            </button>
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors shadow-xs">
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{uploading ? "Uploading..." : "Upload File"}</span>
              <input
                type="file"
                multiple
                className="hidden"
                onChange={(e) => uploadFiles(e.target.files)}
              />
            </label>
          </div>
        </div>

        {/* Drag & Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            uploadFiles(e.dataTransfer.files);
          }}
          className={`rounded-2xl border-2 border-dashed p-5 text-center transition-all ${
            dragActive
              ? "border-indigo-500 bg-indigo-50/70"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 text-xs text-slate-600">
            <CloudUpload className={`h-5 w-5 ${dragActive ? "text-indigo-600" : "text-slate-400"}`} />
            <span>
              Drag & drop files here to upload to{" "}
              <strong className="text-slate-900">
                {breadcrumbs.at(-1)?.name || "Vault Root"}
              </strong>{" "}
              (PDF, Office, PNG/JPG, TXT, ZIP · max 50 MB)
            </span>
          </div>
        </div>

        {/* Subfolders Strip */}
        {visibleSubfolders.length > 0 && !search && (
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
              Folders
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {visibleSubfolders.map((folder) => (
                <button
                  key={folder.id}
                  onClick={() => setCurrentFolderId(folder.id)}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/30 p-3 text-left transition-all"
                >
                  <div className="h-9 w-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <FolderIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {folder.name}
                    </p>
                    <p className="text-[11px] text-slate-400">Open folder</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Filter, Search & View Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files by name..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="all">All Types</option>
              <option value="document">Documents</option>
              <option value="image">Images</option>
              <option value="spreadsheet">Spreadsheets</option>
              <option value="presentation">Presentations</option>
              <option value="archive">Archives</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="created_at">Newest First</option>
              <option value="original_name">Name (A–Z)</option>
              <option value="file_size">File Size</option>
            </select>

            <div className="flex rounded-xl border border-slate-200 bg-white p-0.5">
              <button
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-lg ${
                  viewMode === "list" ? "bg-slate-100 text-slate-900" : "text-slate-400"
                }`}
                title="List view"
              >
                <ListIcon className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-lg ${
                  viewMode === "grid" ? "bg-slate-100 text-slate-900" : "text-slate-400"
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
          <div className="flex items-center justify-center h-48 bg-white rounded-2xl border border-slate-200">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          </div>
        ) : files.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-sm font-semibold text-slate-800">No files found</p>
            <p className="text-xs text-slate-500 mt-1">
              Upload a file above or adjust your search/filter criteria.
            </p>
          </div>
        ) : viewMode === "list" ? (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">File Name</th>
                    <th className="py-3 px-4">Size</th>
                    <th className="py-3 px-4 hidden sm:table-cell">Uploaded</th>
                    <th className="py-3 px-4 hidden md:table-cell">Owner</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {files.map((file) => (
                    <tr key={file.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileTypeBadge fileType={file.file_type} fileName={file.original_name} />
                          <button
                            onClick={() => setPreviewFile(file)}
                            className="font-semibold text-slate-900 hover:text-indigo-600 truncate max-w-[240px] sm:max-w-xs text-left"
                          >
                            {file.original_name}
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono">
                        {formatBytes(file.file_size)}
                      </td>
                      <td className="py-3 px-4 text-slate-500 hidden sm:table-cell">
                        {formatRelativeTime(file.created_at)}
                      </td>
                      <td className="py-3 px-4 text-slate-600 hidden md:table-cell">
                        {file.uploader?.full_name || "Member"}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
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
                          <button
                            onClick={() => {
                              setRenamingFile(file);
                              setRenameValue(file.original_name);
                            }}
                            title="Rename"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setMovingFile(file);
                              setMoveTargetFolderId(file.folder_id || "");
                            }}
                            title="Move to folder"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                          >
                            <FolderInput className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(file)}
                            title="Delete"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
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
                className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-4 hover:border-indigo-200 transition-all"
              >
                <div className="flex items-start justify-between">
                  <FileTypeBadge fileType={file.file_type} fileName={file.original_name} size="lg" />
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleDownload(file)}
                      title="Download"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setMovingFile(file);
                        setMoveTargetFolderId(file.folder_id || "");
                      }}
                      title="Move to folder"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                    >
                      <FolderInput className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(file)}
                      title="Delete"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div>
                  <button
                    onClick={() => setPreviewFile(file)}
                    className="text-xs font-bold text-slate-900 hover:text-indigo-600 truncate block w-full text-left"
                  >
                    {file.original_name}
                  </button>
                  <p className="text-[11px] text-slate-500 mt-1">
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

      {/* Rename Modal */}
      {renamingFile && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="bg-white rounded-2xl border border-slate-200 p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">Rename File</h3>
            <input
              autoFocus
              type="text"
              required
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingFile(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move File Modal */}
      {movingFile && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleMoveSubmit}
            className="bg-white rounded-2xl border border-slate-200 p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900">Move File</h3>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                Select destination for {movingFile.original_name}
              </p>
            </div>
            <select
              value={moveTargetFolderId}
              onChange={(e) => setMoveTargetFolderId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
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
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={moving}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {moving ? "Moving..." : "Move File"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Folder Modal */}
      {newFolderOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateFolder}
            className="bg-white rounded-2xl border border-slate-200 p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">Create New Folder</h3>
            <input
              autoFocus
              type="text"
              required
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="e.g. Semester 6 Notes"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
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
    <Suspense fallback={<div className="min-h-screen bg-[#F8F9FB]" />}>
      <FilesVaultContent />
    </Suspense>
  );
}

