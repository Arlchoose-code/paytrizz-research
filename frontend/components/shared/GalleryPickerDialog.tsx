"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Crop, Images, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type { MediaAsset } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  CROP_PRESETS,
  ImageCropDialog,
  type CropPresetKey,
  type CropSpec,
} from "./ImageCropDialog";
import type { UploadModule } from "./ImagePickerDialog";

interface GalleryPickerDialogProps {
  onAdd: (assets: MediaAsset[]) => void;
  existingMediaIds?: number[];
  endpoint?: string;
  module?: UploadModule;
  cropPreset?: CropPresetKey;
  label?: string;
}

interface QueuedFile {
  id: string;
  file: File;
  previewUrl: string;
  manuallyCropped: boolean;
}

function autoCropImageFile(file: File, spec: CropSpec): Promise<File> {
  if (file.type === "image/gif") return Promise.resolve(file);
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || spec.width;
        const srcH = img.naturalHeight || spec.height;
        const srcAspect = srcW / srcH;

        let cropW = srcW;
        let cropH = srcH;
        let cropX = 0;
        let cropY = 0;

        if (srcAspect > spec.aspect) {
          cropH = srcH;
          cropW = Math.round(srcH * spec.aspect);
          cropX = Math.floor((srcW - cropW) / 2);
        } else {
          cropW = srcW;
          cropH = Math.round(srcW / spec.aspect);
          cropY = Math.floor((srcH - cropH) / 2);
        }

        const canvas = document.createElement("canvas");
        canvas.width = spec.width;
        canvas.height = spec.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, spec.width, spec.height);

        const baseName = file.name.replace(/\.[^.]+$/, "") || "gallery-photo";
        const preferWebp = true;
        const mime = preferWebp ? "image/webp" : "image/jpeg";
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              resolve(file);
              return;
            }
            const ext = blob.type === "image/webp" ? ".webp" : ".jpg";
            resolve(new File([blob], `${baseName}${ext}`, { type: blob.type || mime }));
          },
          mime,
          0.9
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function GalleryPickerDialog({
  onAdd,
  existingMediaIds = [],
  endpoint = "/api/admin/media",
  module: uploadModule = "work",
  cropPreset = "cover",
  label = "Add Gallery Photos",
}: GalleryPickerDialogProps) {
  const spec = CROP_PRESETS[cropPreset];
  const [open, setOpen] = useState(false);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [croppingItemId, setCroppingItemId] = useState<string | null>(null);
  const queueRef = useRef<QueuedFile[]>([]);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    return () => {
      queueRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    apiFetch(`${endpoint}?visibility=public&kind=image&per_page=60`)
      .then((res) => {
        if (active) setAssets(unwrapList<MediaAsset>(res.data));
      })
      .catch(() => {
        if (active) setAssets([]);
      });
    return () => {
      active = false;
    };
  }, [open, endpoint]);

  const clearQueue = () => {
    setQueue((prev) => {
      prev.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      return [];
    });
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setSelectedIds([]);
      setDragActive(false);
      setCroppingItemId(null);
      clearQueue();
    }
  };

  const enqueueFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (incoming.length === 0) {
      toast.error("Please choose valid image files (JPG, PNG, WebP, or GIF).");
      return;
    }
    const nextItems: QueuedFile[] = incoming.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      manuallyCropped: false,
    }));
    setQueue((prev) => [...prev, ...nextItems]);
  };

  const removeQueueItem = (id: string) => {
    setQueue((prev) => {
      const target = prev.find((q) => q.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((q) => q.id !== id);
    });
  };

  const handleUploadQueue = async () => {
    if (queue.length === 0) return;
    setUploading(true);
    setProgress({ done: 0, total: queue.length });
    const uploaded: MediaAsset[] = [];
    let failedCount = 0;

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        const prepared = item.manuallyCropped
          ? item.file
          : await autoCropImageFile(item.file, spec);
        const fd = new FormData();
        fd.append("file", prepared);
        fd.append("visibility", "public");
        fd.append("module", uploadModule);
        const res = await apiFetch<MediaAsset>(endpoint, { method: "POST", body: fd });
        if (res.data?.id) {
          uploaded.push(res.data);
        } else {
          failedCount++;
        }
      } catch {
        failedCount++;
      } finally {
        setProgress({ done: i + 1, total: queue.length });
      }
    }

    setUploading(false);
    if (uploaded.length > 0) {
      onAdd(uploaded);
      setAssets((prev) => [...uploaded, ...prev]);
      toast.success(
        `Added ${uploaded.length} photo${uploaded.length === 1 ? "" : "s"} to gallery${
          failedCount > 0 ? ` (${failedCount} failed)` : ""
        }`
      );
      handleOpenChange(false);
    } else if (failedCount > 0) {
      toast.error(`Failed to upload ${failedCount} photo${failedCount === 1 ? "" : "s"}`);
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddSelected = () => {
    const picked = selectedIds
      .map((id) => assets.find((a) => a.id === id))
      .filter((a): a is MediaAsset => Boolean(a));
    if (picked.length === 0) return;
    onAdd(picked);
    toast.success(`Added ${picked.length} photo${picked.length === 1 ? "" : "s"} to gallery`);
    handleOpenChange(false);
  };

  const handleDeleteAsset = async (e: React.MouseEvent, asset: MediaAsset) => {
    e.stopPropagation();
    try {
      await apiFetch(`${endpoint}/${asset.id}`, { method: "DELETE" });
      setAssets((prev) => prev.filter((a) => a.id !== asset.id));
      setSelectedIds((prev) => prev.filter((id) => id !== asset.id));
      toast.success("File deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete file");
    }
  };

  const croppingItem = queue.find((q) => q.id === croppingItemId) || null;
  const existingSet = new Set(existingMediaIds);

  return (
    <div className="min-w-0">
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Images className="h-3.5 w-3.5" />
        {label}
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-3xl w-[calc(100vw-1.5rem)] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Gallery Photos | {spec.label} ({spec.ratioLabel})</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 min-w-0">
            {/* Multi-file Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                if (e.dataTransfer.files?.length) {
                  enqueueFiles(e.dataTransfer.files);
                }
              }}
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                dragActive
                  ? "border-[#FCCF00] bg-[#FFFDF0]"
                  : "border-[#D4D0C5] bg-[#FAFAF7]"
              }`}
            >
              <Upload className="h-6 w-6 text-[#5A6068] mx-auto mb-2" />
              <p className="text-sm font-medium text-[#1D2023]">
                Drag &amp; drop multiple photos here
              </p>
              <p className="text-xs text-[#5A6068] mt-1">
                JPG, PNG, WebP, or GIF (auto center-cropped to {spec.ratioLabel}, {spec.width}x{spec.height} px).
              </p>
              <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#FCCF00] px-3.5 py-2 text-xs font-semibold text-[#1D2023] hover:bg-[#E5BC00] active:bg-[#E5BC00] transition-colors">
                <Upload className="h-3.5 w-3.5" />
                Select Multiple Photos
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      enqueueFiles(e.target.files);
                    }
                    e.target.value = "";
                  }}
                  disabled={uploading}
                />
              </label>
            </div>

            {/* Queued Upload Batch */}
            {queue.length > 0 && (
              <div className="space-y-3 rounded-xl border border-[#FCCF00] bg-[#FFFDF0] p-4 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs uppercase tracking-wider font-semibold text-[#1D2023]">
                    Ready to upload ({queue.length})
                  </span>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={clearQueue}
                    className="text-xs text-[#5A6068] underline underline-offset-2 hover:text-[#1D2023] disabled:opacity-50 cursor-pointer"
                  >
                    Clear queue
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {queue.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-[#E5E2D9] bg-white overflow-hidden min-w-0"
                    >
                      <div className="relative aspect-[16/10] bg-[#1D2023]/5 overflow-hidden">
                        <img
                          src={item.previewUrl}
                          alt={item.file.name}
                          className="h-full w-full object-cover"
                        />
                        {item.manuallyCropped && (
                          <span className="absolute left-1.5 top-1.5 rounded bg-[#1D2023]/85 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#FCCF00]">
                            Cropped
                          </span>
                        )}
                      </div>
                      <div className="p-2 space-y-1.5 min-w-0">
                        <div className="text-[11px] text-[#2A2E33] truncate" title={item.file.name}>
                          {item.file.name}
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          {item.file.type !== "image/gif" ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={uploading}
                              onClick={() => setCroppingItemId(item.id)}
                              className="h-7 px-2 text-[11px]"
                            >
                              <Crop className="h-3 w-3" /> Crop
                            </Button>
                          ) : (
                            <span />
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={uploading}
                            onClick={() => removeQueueItem(item.id)}
                            aria-label={`Remove ${item.file.name}`}
                            className="h-7 w-7 text-red-600"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="accent"
                    disabled={uploading}
                    onClick={handleUploadQueue}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploading
                      ? `Uploading ${progress.done}/${progress.total}...`
                      : `Upload & Add ${queue.length} Photo${queue.length === 1 ? "" : "s"}`}
                  </Button>
                </div>
              </div>
            )}

            {/* Existing Library Multi-Select */}
            <div className="space-y-3 border-t border-[#E5E2D9] pt-4 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs uppercase tracking-wider font-semibold text-[#1D2023]">
                  Or pick multiple from Media Library
                </span>
                {selectedIds.length > 0 && (
                  <span className="font-mono text-[11px] text-[#5A6068]">
                    {selectedIds.length} selected
                  </span>
                )}
              </div>

              {assets.length === 0 ? (
                <p className="text-sm text-[#5A6068] py-6 text-center">No images uploaded yet.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-[45vh] overflow-y-auto pr-1">
                  {assets.map((asset) => {
                    const thumb = asset.path_thumb || asset.path_medium || asset.path_original;
                    const selected = selectedIds.includes(asset.id);
                    const inGallery = existingSet.has(asset.id);
                    return (
                      <div
                        key={asset.id}
                        className={`group relative overflow-hidden rounded-lg border bg-[#F7F6F2] transition-all ${
                          selected
                            ? "border-[#FCCF00] ring-2 ring-[#FCCF00]"
                            : "border-[#E5E2D9] hover:border-[#1D2023]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSelect(asset.id)}
                          aria-pressed={selected}
                          className="w-full text-left cursor-pointer"
                        >
                          <div className="relative aspect-[16/10] w-full overflow-hidden flex items-center justify-center bg-[#EFECE3]">
                            <img
                              src={thumb}
                              alt={asset.original_name}
                              className="h-full w-full object-cover"
                            />
                            <span
                              className={`absolute left-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-md border text-[#1D2023] transition-colors ${
                                selected
                                  ? "border-[#1D2023] bg-[#FCCF00]"
                                  : "border-white/80 bg-white/85"
                              }`}
                            >
                              {selected && <Check className="h-3.5 w-3.5" />}
                            </span>
                            {inGallery && (
                              <span className="absolute bottom-1 left-1 rounded bg-[#1D2023]/80 px-1.5 py-0.5 font-mono text-[9px] uppercase text-white">
                                In gallery
                              </span>
                            )}
                          </div>
                          <div className="p-1.5 text-[11px] truncate text-[#5A6068]">
                            {asset.original_name}
                          </div>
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

              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5E2D9]">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedIds([])}
                  >
                    Clear Selection
                  </Button>
                  <Button type="button" variant="accent" size="sm" onClick={handleAddSelected}>
                    Add {selectedIds.length} Selected
                  </Button>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ImageCropDialog
        open={Boolean(croppingItem)}
        file={croppingItem?.file || null}
        preset={cropPreset}
        onCancel={() => setCroppingItemId(null)}
        onConfirm={(croppedFile) => {
          if (!croppingItem) return;
          const nextPreview = URL.createObjectURL(croppedFile);
          setQueue((prev) =>
            prev.map((q) => {
              if (q.id !== croppingItem.id) return q;
              URL.revokeObjectURL(q.previewUrl);
              return { ...q, file: croppedFile, previewUrl: nextPreview, manuallyCropped: true };
            })
          );
          setCroppingItemId(null);
        }}
      />
    </div>
  );
}
