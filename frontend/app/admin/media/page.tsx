"use client";

import React, { useEffect, useState } from "react";
import { Download, FileText, Pencil, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { MediaAsset, PaginatedData } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { cropPresetForModule, ImageCropDialog } from "@/components/shared/ImageCropDialog";
import { Pagination } from "@/components/shared/Pagination";
import { formatBytes } from "@/lib/utils/format";

const MODULES = ["work", "model", "publication", "team", "page", "setting", "certificate"];

export default function AdminMediaPage() {
  const [data, setData] = useState<PaginatedData<MediaAsset> | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");
  const [uploadModule, setUploadModule] = useState("work");
  const [uploadVisibility, setUploadVisibility] = useState<"public" | "private">("public");
  const [uploading, setUploading] = useState(false);

  const [editing, setEditing] = useState<MediaAsset | null>(null);
  const [altText, setAltText] = useState("");
  const [delTarget, setDelTarget] = useState<MediaAsset | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);

  const load = async (p = page, q = search, mf = moduleFilter, kf = kindFilter) => {
    const params = new URLSearchParams({ page: String(p), per_page: "16" });
    if (q.trim()) params.set("search", q.trim());
    if (mf !== "all") params.set("module", mf);
    if (kf !== "all") params.set("kind", kf);
    const res = await apiFetch<PaginatedData<MediaAsset>>(`/api/admin/media?${params.toString()}`);
    setData(res.data || null);
  };

  useEffect(() => {
    void load(page, search, moduleFilter, kindFilter).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, moduleFilter, kindFilter]);

  const items = data?.data || [];

  const performUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("visibility", uploadVisibility);
      fd.append("module", uploadModule);
      await apiFetch("/api/admin/media", { method: "POST", body: fd });
      toast.success("Uploaded successfully");
      setPage(1);
      await load(1, search);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.type.startsWith("image/") && file.type !== "image/gif") {
      setCropFile(file);
      return;
    }
    await performUpload(file);
  };

  const saveAlt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await apiFetch(`/api/admin/media/${editing.id}`, {
        method: "PUT",
        body: JSON.stringify({ alt_text: altText }),
      });
      toast.success("Media alt text updated");
      setEditing(null);
      await load(page, search);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Assets</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Media Library</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Upload module"
            value={uploadModule}
            onChange={(e) => setUploadModule(e.target.value)}
            className="h-10 rounded-lg border border-[#D4D0C5] bg-white px-3 text-xs font-mono capitalize"
          >
            {MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select
            aria-label="Upload visibility"
            value={uploadVisibility}
            onChange={(e) => setUploadVisibility(e.target.value as "public" | "private")}
            className="h-10 rounded-lg border border-[#D4D0C5] bg-white px-3 text-xs font-mono"
          >
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#FCCF00] px-4 py-2.5 text-sm font-semibold text-[#1D2023] hover:bg-[#E5BC00]">
            <Upload className="h-4 w-4" />
            {uploading ? "Uploading..." : "Upload Image / PDF"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,application/pdf" className="hidden" onChange={upload} disabled={uploading} />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <select value={moduleFilter} onChange={(e) => { setPage(1); setModuleFilter(e.target.value); }} className="h-9 rounded-md border border-[#D4D0C5] bg-white px-3 text-xs capitalize">
          <option value="all">All Modules</option>
          {MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select value={kindFilter} onChange={(e) => { setPage(1); setKindFilter(e.target.value); }} className="h-9 rounded-md border border-[#D4D0C5] bg-white px-3 text-xs">
          <option value="all">All Types</option>
          <option value="image">Images</option>
          <option value="document">Documents</option>
        </select>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void load(1, search, moduleFilter, kindFilter);
          }}
          className="flex gap-2 flex-1 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search filename or alt text..." className="pl-9" />
          </div>
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-[#E5E2D9] bg-white p-12 text-center text-sm text-[#5A6068]">
          No media uploaded yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((a) => (
            <div key={a.id} className="rounded-xl border border-[#E5E2D9] bg-white overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-[#F7F6F2] flex items-center justify-center overflow-hidden">
                {a.kind === "document" ? (
                  <FileText className="h-10 w-10 text-[#5A6068]" />
                ) : (
                  <img
                    src={
                      a.visibility === "private" || (a.path_thumb || a.path_original).startsWith("private://")
                        ? `/api/admin/media/${a.id}/download`
                        : a.path_thumb || a.path_original
                    }
                    alt={a.alt_text || a.original_name}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate text-[#1D2023]">{a.original_name}</div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <Badge variant="soft">{a.module}</Badge>
                    <span className="font-mono text-[10px] text-[#5A6068]">{formatBytes(a.size_bytes)}</span>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-1 pt-1 border-t border-[#EFECE3]">
                  <a
                    href={`/api/admin/media/${a.id}/download`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#5A6068] hover:bg-[#F7F6F2] hover:text-[#1D2023]"
                    title="Download"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                  <Button size="icon" variant="ghost" title="Edit alt text" onClick={() => { setEditing(a); setAltText(a.alt_text || ""); }}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" title="Delete" onClick={() => setDelTarget(a)}>
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {data && (
        <Pagination currentPage={data.current_page} lastPage={data.last_page} total={data.total} perPage={data.per_page} onPageChange={setPage} />
      )}

      <Dialog open={Boolean(editing)} onOpenChange={() => setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Edit Media Details</DialogTitle></DialogHeader>
          <form onSubmit={saveAlt} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Alt Text</Label>
              <Input value={altText} onChange={(e) => setAltText(e.target.value)} placeholder="Describe this image for accessibility and SEO" />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" variant="accent">Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(delTarget)}
        onOpenChange={() => setDelTarget(null)}
        title="Delete Media File"
        description={`Delete "${delTarget?.original_name}" permanently?`}
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!delTarget) return;
          await apiFetch(`/api/admin/media/${delTarget.id}`, { method: "DELETE" });
          toast.success("Deleted");
          setDelTarget(null);
          await load(page, search);
        }}
      />

      <ImageCropDialog
        open={Boolean(cropFile)}
        file={cropFile}
        preset={cropPresetForModule(uploadModule)}
        onCancel={() => setCropFile(null)}
        onConfirm={async (cropped) => {
          setCropFile(null);
          await performUpload(cropped);
        }}
      />
    </div>
  );
}
