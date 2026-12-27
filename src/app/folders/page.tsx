"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FolderOpen, FolderPlus, Pencil, Trash2, ArrowRight, Loader2, Search } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { formatRelativeTime } from "@/lib/utils";
import type { Folder } from "@/types/database";
import { useToast } from "@/components/ui/toast";

export default function FoldersPage() {
  const { toast } = useToast();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);

  const [renamingFolder, setRenamingFolder] = useState<Folder | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [deletingFolder, setDeletingFolder] = useState<Folder | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadFolders = useCallback(async () => {
    try {
      const res = await fetch("/api/folders");
      const data = await res.json().catch(() => ({ folders: [] }));
      if (!res.ok) {
        setError(data.error || "Failed to load folders");
      } else {
        setError(null);
        setFolders(data.folders ?? []);
      }
    } catch {
      setError("Network error while loading folders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await loadFolders();
    })();
  }, [loadFolders]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setCreating(true);
    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        toast({ title: "Error", description: payload?.error || "Could not create folder", type: "error" });
        return;
      }
      toast({ title: "Folder created", type: "success" });
      setName("");
      loadFolders();
    } finally {
      setCreating(false);
    }
  }

  async function handleRenameSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!renamingFolder) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      toast({ title: "Folder name cannot be empty", type: "error" });
      return;
    }
    setRenaming(true);
    try {
      const res = await fetch(`/api/folders/${renamingFolder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        toast({ title: "Rename failed", description: payload?.error || "Could not rename folder", type: "error" });
        return;
      }
      toast({ title: "Folder renamed", type: "success" });
      setRenamingFolder(null);
      loadFolders();
    } finally {
      setRenaming(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingFolder) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/folders/${deletingFolder.id}`, { method: "DELETE" });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        toast({ title: "Delete failed", description: payload?.error || "Could not delete folder", type: "error" });
        return;
      }
      toast({ title: "Folder deleted", type: "info" });
      setDeletingFolder(null);
      loadFolders();
    } finally {
      setDeleting(false);
    }
  }

  const filtered = folders.filter((f) =>
    f.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main)]">Folders</h1>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              Organize your institution&apos;s documents into structured directories.
            </p>
          </div>

          <form onSubmit={handleCreate} className="flex items-center gap-2">
            <input
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New folder name..."
              className="input-token rounded-xl px-3.5 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 transition-all"
              style={{ backgroundColor: "var(--accent-folders)" }}
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Create
            </button>
          </form>
        </div>

        <div className="relative max-w-sm">
          <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter folders..."
            className="input-token w-full rounded-xl pl-10 pr-3.5 py-2 text-xs"
          />
        </div>

        {loading ? (
          <div className="glass-card rounded-2xl flex items-center justify-center h-48">
            <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--accent-folders)" }} />
          </div>
        ) : error ? (
          <div
            className="rounded-2xl border p-8 text-center text-xs font-medium"
            style={{
              backgroundColor: "var(--accent-members-tint)",
              borderColor: "var(--border-strong)",
              color: "var(--accent-members)",
            }}
          >
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card rounded-2xl p-12 text-center">
            <p className="text-sm font-semibold text-[var(--text-main)]">
              {folders.length === 0 ? "No folders yet" : "No matching folders"}
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Create a folder above to group files by department, semester, or project.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((folder) => (
              <div
                key={folder.id}
                className="glass-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[var(--border-strong)] transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: "var(--accent-folders-tint)",
                        color: "var(--accent-folders)",
                      }}
                    >
                      <FolderOpen className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[var(--text-main)] truncate">
                        {folder.name}
                      </h3>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Created {formatRelativeTime(folder.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => {
                        setRenamingFolder(folder);
                        setRenameValue(folder.name);
                      }}
                      title="Rename folder"
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-recessed)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setDeletingFolder(folder)}
                      title="Delete folder"
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-members)] hover:bg-[var(--accent-members-tint)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <Link
                  href={`/files?folderId=${folder.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                  style={{ color: "var(--accent-folders)" }}
                >
                  Open in Vault
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rename Modal */}
      {renamingFolder && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="glass-elevated rounded-2xl p-6 w-full max-w-md space-y-4"
          >
            <h3 className="text-base font-bold text-[var(--text-main)]">Rename Folder</h3>
            <input
              autoFocus
              type="text"
              required
              maxLength={120}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="input-token w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingFolder(null)}
                className="rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={renaming}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: "var(--accent-folders)" }}
              >
                {renaming ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingFolder && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-elevated rounded-2xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-[var(--text-main)]">Delete Folder</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Delete folder <strong className="text-[var(--text-main)]">{deletingFolder.name}</strong>?
              Files inside will move to Vault Root.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingFolder(null)}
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
                {deleting ? "Deleting..." : "Delete Folder"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
