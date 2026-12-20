"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FolderOpen, FolderPlus, Pencil, Trash2, ArrowRight, Loader2 } from "lucide-react";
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
  const [creating, setCreating] = useState(false);

  const [renamingFolder, setRenamingFolder] = useState<Folder | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);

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
    const res = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed }),
    });
    const payload = await res.json();
    setCreating(false);
    if (!res.ok) {
      toast({ title: "Error", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "Folder created", type: "success" });
    setName("");
    loadFolders();
  }

  async function handleRenameSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!renamingFolder) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      toast({ title: "Folder name cannot be empty", type: "error" });
      return;
    }
    if (trimmed.length > 120) {
      toast({ title: "Folder name must be 120 characters or fewer", type: "error" });
      return;
    }
    setRenaming(true);
    const res = await fetch(`/api/folders/${renamingFolder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed }),
    });
    const payload = await res.json();
    setRenaming(false);
    if (!res.ok) {
      toast({ title: "Rename failed", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "Folder renamed", type: "success" });
    setRenamingFolder(null);
    loadFolders();
  }

  async function handleDelete(folder: Folder) {
    if (!confirm(`Delete folder "${folder.name}"? Files inside will move to Vault Root.`)) return;
    const res = await fetch(`/api/folders/${folder.id}`, { method: "DELETE" });
    const payload = await res.json();
    if (!res.ok) {
      toast({ title: "Delete failed", description: payload.error, type: "error" });
      return;
    }
    toast({ title: "Folder deleted", type: "info" });
    loadFolders();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">Folders</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Organize your institution&apos;s documents into logical directories.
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
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Create
            </button>
          </form>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-48 bg-white rounded-2xl border border-slate-200">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-xs font-medium text-rose-700">
            {error}
          </div>
        ) : folders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-sm font-semibold text-slate-800">No folders yet</p>
            <p className="text-xs text-slate-500 mt-1">Create your first folder above.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {folders.map((folder) => (
              <div
                key={folder.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-4 hover:border-indigo-200 transition-all"
              >
                <div className="flex items-start justify-between">
                  <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <FolderOpen className="h-5 w-5" />
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setRenamingFolder(folder);
                        setRenameValue(folder.name);
                      }}
                      title="Rename folder"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(folder)}
                      title="Delete folder"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 truncate">{folder.name}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Created {formatRelativeTime(folder.created_at)}
                    </p>
                  </div>
                  <Link
                    href={`/files?folderId=${folder.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 shrink-0"
                  >
                    Open
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rename Folder Modal */}
      {renamingFolder && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="bg-white rounded-2xl border border-slate-200 p-6 w-full max-w-md space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">Rename Folder</h3>
            <input
              autoFocus
              type="text"
              required
              maxLength={120}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingFolder(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={renaming}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {renaming ? "Saving..." : "Save Name"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
