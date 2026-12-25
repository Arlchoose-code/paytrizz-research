"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, FileText, ImagePlus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type { MediaAsset } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  CROP_PRESETS,
  cropPresetForModule,
  ImageCropDialog,
  type CropPresetKey,
} from "./ImageCropDialog";

export type UploadModule =
  | "model"
  | "work"
  | "publication"
  | "team"
  | "page"
  | "setting"
  | "certificate";

interface ImagePickerDialogProps {
  mediaId: number | null;
  previewUrl?: string | null;
  fileName?: string | null;
  onChange: (media: MediaAsset | null) => void;
  label?: string;
  endpoint?: string;
  module?: UploadModule;
  cropPreset?: CropPresetKey;
  kind?: "image" | "document" | "any";
  visibility?: "public" | "private";
}

function resolveMediaSrc(url: string | null | undefined, id: number | null, endpoint: string): string {
  if (!url) return "";
  if (url.startsWith("private://") && id) {
    return `${endpoint}/${id}/download`;
  }
  return url;
}

export function ImagePickerDialog({
  mediaId,
  previewUrl,
  fileName,
  onChange,
  label = "Cover Image",
  endpoint = "/api/admin/media",
  module: uploadModule = "work",
  cropPreset,
  kind = "image",
  visibility = "public",
}: ImagePickerDialogProps) {
  const [open, setOpen] = useState(false);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [uploading, setUploading] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);

  const resolvedPreset: CropPresetKey = cropPreset ?? cropPresetForModule(uploadModule);
  const cropSpec = CROP_PRESETS[resolvedPreset];
  const isSquareThumb =
    resolvedPreset === "avatar" ||
    resolvedPreset === "logo" ||
    resolvedPreset === "logo_dark" ||
    resolvedPreset === "favicon";
  const isLogoContain =
    resolvedPreset === "logo" ||
    resolvedPreset === "logo_dark" ||
    resolvedPreset === "favicon";

  useEffect(() => {
    if (!open) return;
    let active = true;
    const kindParam = kind === "any" ? "" : `&kind=${kind}`;
    apiFetch(`${endpoint}?visibility=${visibility}${kindParam}&per_page=50`)
      .then((res) => {
        if (active) setAssets(unwrapList<MediaAsset>(res.data));
      })
      .catch(() => {
        if (active) setAssets([]);
      });
    return () => {
      active = false;
    };
  }, [open, endpoint, kind, visibility]);

  const handleDeleteAsset = async (e: React.MouseEvent, asset: MediaAsset) => {
    e.stopPropagation();
    try {
      await apiFetch(`${endpoint}/${asset.id}`, { method: "DELETE" });
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
      if (mediaId === asset.id) {
        onChange(null);
      }
      toast.success("File deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete file");
    }
  };

  const performUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("visibility", visibility);
      fd.append("module", uploadModule);
      const res = await apiFetch<MediaAsset>(endpoint, { method: "POST", body: fd });
      if (res.data?.id) {
        onChange(res.data);
        setAssets((prev) => [res.data, ...prev]);
        setOpen(false);
        toast.success(file.type === "application/pdf" ? "Document uploaded" : "Image uploaded");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.type.startsWith("image/") && file.type !== "image/gif") {
      setCropFile(file);
      return;
    }
    await performUpload(file);
  };

  const isDocPreview =
    Boolean(mediaId) &&
    (kind === "document" ||
      (kind === "any" &&
        Boolean(previewUrl?.toLowerCase().endsWith(".pdf") || fileName?.toLowerCase().endsWith(".pdf"))));

  const resolvedPreview = resolveMediaSrc(previewUrl, mediaId, endpoint);

  return (
    <div className="flex flex-wrap items-center gap-3 min-w-0">
      <div
        className={`shrink-0 overflow-hidden rounded-lg border border-[#E5E2D9] flex items-center justify-center ${
          isSquareThumb || kind === "document" ? "h-16 w-16" : "h-16 w-24"
        } ${resolvedPreset === "logo_dark" ? "bg-[#141619]" : "bg-[#F7F6F2]"}`}
      >
        {resolvedPreview && !isDocPreview && (kind === "image" || kind === "any") ? (
          <img
            src={resolvedPreview}
            alt={label}
            className={`h-full w-full ${isLogoContain ? "object-contain p-1.5" : "object-cover"}`}
          />
        ) : isDocPreview ? (
          <FileText className="h-5 w-5 text-[#1D2023]" />
        ) : kind === "document" ? (
          <FileText className="h-5 w-5 text-[#8E939A]" />
        ) : (
          <ImagePlus className="h-5 w-5 text-[#8E939A]" />
        )}
      </div>
      <div className="flex flex-col gap-1.5 min-w-0">
        {isDocPreview && (
          <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
            <span className="font-medium text-[#1D2023] truncate max-w-[190px]" title={fileName || "Attached PDF"}>
              {fileName || "Attached PDF"}
            </span>
            {resolvedPreview && (
              <a
                href={resolvedPreview}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#1D2023] underline decoration-[#FCCF00] decoration-2 shrink-0"
              >
                Open <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
            {kind === "document" ? <FileText className="h-3.5 w-3.5" /> : <ImagePlus className="h-3.5 w-3.5" />}
            {mediaId ? "Change" : "Choose / Upload"}
          </Button>
          {mediaId && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
              Clear
            </Button>
          )}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl w-[calc(100vw-1.5rem)] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Select {kind === "document" ? "PDF Document" : kind === "any" ? "Image or PDF" : "Media"} | {label}
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-wrap items-center justify-between border-b border-[#E5E2D9] pb-3 mb-4 gap-3">
            <div className="space-y-0.5">
              <p className="text-xs text-[#5A6068]">
                {kind === "document"
                  ? "Upload PDF (max 15 MB)."
                  : kind === "any"
                  ? "Upload image (JPG/PNG/WebP/GIF) or PDF (max 15 MB)."
                  : "Upload JPG, PNG, WebP, or GIF (max 10 MB, auto-converted to WebP)."}
              </p>
              {kind !== "document" && (
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#1D2023]">
                  Locked size: {cropSpec.label} ({cropSpec.ratioLabel}, {cropSpec.width}x{cropSpec.height} px)
                </p>
              )}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#FCCF00] px-3 py-1.5 text-xs font-semibold text-[#1D2023] hover:bg-[#E5BC00] shrink-0">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Uploading..." : "Upload New"}
              <input
                type="file"
                accept={
                  kind === "document"
                    ? "application/pdf"
                    : kind === "any"
                    ? "image/png,image/jpeg,image/webp,image/gif,application/pdf"
                    : "image/png,image/jpeg,image/webp,image/gif"
                }
                className="hidden"
                onChange={handleUpload}
                disabled={uploading}
              />
            </label>
          </div>
          {assets.length === 0 ? (
            <p className="text-sm text-[#5A6068] py-8 text-center">No files uploaded yet.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-[55vh] overflow-y-auto">
              {assets.map((asset) => {
                const rawThumb = asset.path_thumb || asset.path_medium || asset.path_original;
                const thumb = resolveMediaSrc(rawThumb, asset.id, endpoint);
                return (
                  <div
                    key={asset.id}
                    className="group relative overflow-hidden rounded-lg border border-[#E5E2D9] bg-[#F7F6F2] hover:border-[#FCCF00]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onChange(asset);
                        setOpen(false);
                      }}
                      className="w-full text-left cursor-pointer"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden flex items-center justify-center">
                        {asset.kind === "document" ? (
                          <FileText className="h-8 w-8 text-[#5A6068]" />
                        ) : (
                          <img src={thumb} alt={asset.original_name} className="h-full w-full object-cover group-hover:scale-105 transition-transform" />
                        )}
                      </div>
                      <div className="p-1.5 text-[11px] truncate text-[#5A6068]">{asset.original_name}</div>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteAsset(e, asset)}
                      title="Delete file"
                      aria-label={`Delete ${asset.original_name}`}
                      className="absolute right-1.5 top-1.5 rounded-md bg-white/90 p-1 text-red-600 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-red-50 shadow-sm cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ImageCropDialog
        open={Boolean(cropFile)}
        file={cropFile}
        preset={resolvedPreset}
        onCancel={() => setCropFile(null)}
        onConfirm={async (cropped) => {
          setCropFile(null);
          await performUpload(cropped);
        }}
      />
    </div>
  );
}
