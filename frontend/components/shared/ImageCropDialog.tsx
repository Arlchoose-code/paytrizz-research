"use client";

import React, { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, RotateCcw, ZoomIn } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export type CropPresetKey =
  | "avatar"
  | "cover"
  | "og"
  | "logo"
  | "logo_dark"
  | "favicon"
  | "certificate"
  | "editorial";

export interface CropSpec {
  label: string;
  ratioLabel: string;
  width: number;
  height: number;
  aspect: number;
  allowFit: boolean;
  preservePng: boolean;
  darkChecker: boolean;
}

export const CROP_PRESETS: Record<CropPresetKey, CropSpec> = {
  avatar: {
    label: "Profile Photo",
    ratioLabel: "1:1",
    width: 800,
    height: 800,
    aspect: 1,
    allowFit: false,
    preservePng: false,
    darkChecker: false,
  },
  cover: {
    label: "Editorial Cover",
    ratioLabel: "16:10",
    width: 1600,
    height: 1000,
    aspect: 16 / 10,
    allowFit: false,
    preservePng: false,
    darkChecker: false,
  },
  og: {
    label: "OpenGraph Image",
    ratioLabel: "1.91:1",
    width: 1200,
    height: 630,
    aspect: 1200 / 630,
    allowFit: false,
    preservePng: false,
    darkChecker: false,
  },
  logo: {
    label: "Brand Logo (Light)",
    ratioLabel: "1:1",
    width: 512,
    height: 512,
    aspect: 1,
    allowFit: true,
    preservePng: true,
    darkChecker: false,
  },
  logo_dark: {
    label: "Brand Logo (Dark)",
    ratioLabel: "1:1",
    width: 512,
    height: 512,
    aspect: 1,
    allowFit: true,
    preservePng: true,
    darkChecker: true,
  },
  favicon: {
    label: "Favicon",
    ratioLabel: "1:1",
    width: 512,
    height: 512,
    aspect: 1,
    allowFit: true,
    preservePng: true,
    darkChecker: false,
  },
  certificate: {
    label: "Certificate",
    ratioLabel: "4:3",
    width: 1400,
    height: 1050,
    aspect: 4 / 3,
    allowFit: false,
    preservePng: false,
    darkChecker: false,
  },
  editorial: {
    label: "Editorial Visual",
    ratioLabel: "4:3",
    width: 1200,
    height: 900,
    aspect: 4 / 3,
    allowFit: false,
    preservePng: false,
    darkChecker: false,
  },
};

export function cropPresetForModule(mod?: string): CropPresetKey {
  switch (mod) {
    case "team":
      return "avatar";
    case "page":
      return "og";
    case "setting":
      return "logo";
    case "certificate":
      return "certificate";
    default:
      return "cover";
  }
}

export interface ImageCropDialogProps {
  open: boolean;
  file: File | null;
  preset: CropPresetKey;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

export function ImageCropDialog({
  open,
  file,
  preset,
  onCancel,
  onConfirm,
}: ImageCropDialogProps) {
  const spec = CROP_PRESETS[preset];
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  const [imgUrl, setImgUrl] = useState<string>("");
  const [natSize, setNatSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [stageWidth, setStageWidth] = useState(460);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setNatSize({ w: 0, h: 0 });
  }, [file, preset]);

  useEffect(() => {
    if (!file) {
      setImgUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setImgUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!open) return;
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) setStageWidth(Math.max(240, Math.min(520, w)));
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, imgUrl]);

  if (!file || !imgUrl) return null;

  // Responsive stage dimensions with generous padding so oversized image edges remain visible (dimmed)
  const stageW = stageWidth;
  const stageH = Math.round(Math.min(340, Math.max(220, stageW * 0.68)));
  const maxFrameW = Math.max(160, stageW - 48);
  const maxFrameH = Math.max(120, stageH - 48);

  let frameW = maxFrameW;
  let frameH = frameW / spec.aspect;
  if (frameH > maxFrameH) {
    frameH = maxFrameH;
    frameW = frameH * spec.aspect;
  }
  frameW = Math.round(frameW);
  frameH = Math.round(frameH);

  const natW = natSize.w || frameW;
  const natH = natSize.h || frameH;
  const coverScale = Math.max(frameW / natW, frameH / natH);
  const containScale = Math.min(frameW / natW, frameH / natH);

  const baseScale = spec.allowFit ? containScale : coverScale;
  const minZoom = 1;
  const maxZoom = spec.allowFit ? Math.max(3, Number(((coverScale / containScale) * 2.5).toFixed(2))) : 3;
  const clampedZoom = Math.min(maxZoom, Math.max(minZoom, zoom));

  const dispW = natW * baseScale * clampedZoom;
  const dispH = natH * baseScale * clampedZoom;

  const clampOffset = (ox: number, oy: number, w = dispW, h = dispH) => {
    const maxX = spec.allowFit
      ? w >= frameW
        ? (w - frameW) / 2
        : frameW * 0.35
      : Math.max(0, (w - frameW) / 2);
    const maxY = spec.allowFit
      ? h >= frameH
        ? (h - frameH) / 2
        : frameH * 0.35
      : Math.max(0, (h - frameH) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, ox)),
      y: Math.min(maxY, Math.max(-maxY, oy)),
    };
  };

  const activeOffset = clampOffset(offset.x, offset.y);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, ox: activeOffset.x, oy: activeOffset.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setOffset(clampOffset(dragStart.current.ox + dx, dragStart.current.oy + dy));
  };

  const handlePointerUp = () => setDragging(false);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((prev) => {
      const next = Math.min(maxZoom, Math.max(minZoom, Number((prev + delta).toFixed(2))));
      const nextW = natW * baseScale * next;
      const nextH = natH * baseScale * next;
      setOffset((o) => clampOffset(o.x, o.y, nextW, nextH));
      return next;
    });
  };

  const applyZoomMode = (mode: "fit" | "fill") => {
    if (!spec.allowFit) return;
    const targetZoom = mode === "fit" ? 1 : Math.min(maxZoom, Math.max(1, coverScale / containScale));
    const rounded = Number(targetZoom.toFixed(2));
    setZoom(rounded);
    setOffset({ x: 0, y: 0 });
  };

  const exportCropped = () => {
    const img = imgRef.current;
    if (!img || !natSize.w || !natSize.h) {
      onConfirm(file);
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = spec.width;
    canvas.height = spec.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      onConfirm(file);
      return;
    }

    if (!spec.preservePng) {
      ctx.fillStyle = "#141619";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const outScale = spec.width / frameW;
    const imgLeftInFrame = (frameW - dispW) / 2 + activeOffset.x;
    const imgTopInFrame = (frameH - dispH) / 2 + activeOffset.y;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      img,
      imgLeftInFrame * outScale,
      imgTopInFrame * outScale,
      dispW * outScale,
      dispH * outScale
    );

    const usePng = spec.preservePng || file.type === "image/png";
    const targetMime = usePng ? "image/png" : "image/jpeg";
    const ext = usePng ? ".png" : ".jpg";

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          onConfirm(file);
          return;
        }
        const baseName = file.name.replace(/\.[^.]+$/, "");
        onConfirm(new File([blob], `${baseName}-${preset}${ext}`, { type: targetMime }));
      },
      targetMime,
      0.92
    );
  };

  const checkerBg = spec.darkChecker
    ? {
        backgroundColor: "#141619",
        backgroundImage:
          "linear-gradient(45deg, #1E2227 25%, transparent 25%), linear-gradient(-45deg, #1E2227 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1E2227 75%), linear-gradient(-45deg, transparent 75%, #1E2227 75%)",
        backgroundSize: "16px 16px",
        backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
      }
    : spec.preservePng
    ? {
        backgroundColor: "#F2F0EA",
        backgroundImage:
          "linear-gradient(45deg, #E2DFD6 25%, transparent 25%), linear-gradient(-45deg, #E2DFD6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #E2DFD6 75%), linear-gradient(-45deg, transparent 75%, #E2DFD6 75%)",
        backgroundSize: "16px 16px",
        backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
      }
    : { backgroundColor: "#141619" };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onCancel(); }}>
      <DialogContent className="max-w-xl w-[calc(100vw-1.5rem)] max-h-[92vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Adjust & Frame Image</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Read-only Locked Size Metadata */}
          <div className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#1D2023] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FCCF00]">
                {spec.ratioLabel}
              </span>
              <span className="font-medium text-[#1D2023]">{spec.label}</span>
              <span className="font-mono text-[11px] text-[#5A6068]">
                ({spec.width} x {spec.height} px)
              </span>
            </div>
            {natSize.w > 0 && natSize.h > 0 && (
              <span className="font-mono text-[10px] text-[#8E939A]">
                Source: {natSize.w} x {natSize.h}
              </span>
            )}
          </div>

          <p className="text-[11px] text-[#5A6068]">
            Drag to position the center. Areas outside the yellow frame will be cropped to match this slot.
          </p>

          {/* Responsive Crop Stage showing full image with dimmed outside area */}
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            style={{ height: stageH, ...checkerBg }}
            className="relative w-full overflow-hidden rounded-xl border border-[#D4D0C5] select-none touch-none cursor-grab active:cursor-grabbing flex items-center justify-center"
          >
            <img
              ref={imgRef}
              src={imgUrl}
              alt="Crop preview"
              draggable={false}
              onLoad={(e) => {
                const im = e.currentTarget;
                setNatSize({ w: im.naturalWidth, h: im.naturalHeight });
              }}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: dispW,
                height: dispH,
                maxWidth: "none",
                transform: `translate(calc(-50% + ${activeOffset.x}px), calc(-50% + ${activeOffset.y}px))`,
              }}
            />

            {/* Dimmed Mask + Crisp Yellow Crop Frame */}
            <div
              style={{
                width: frameW,
                height: frameH,
                boxShadow: "0 0 0 9999px rgba(15, 17, 20, 0.72)",
              }}
              className="pointer-events-none relative z-10 border-2 border-[#FCCF00]"
            >
              {/* Rule-of-thirds guides */}
              <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="border border-white/20" />
                ))}
              </div>
              {/* Corner accents */}
              <span className="absolute -left-0.5 -top-0.5 h-3.5 w-3.5 border-l-[3px] border-t-[3px] border-[#FCCF00]" />
              <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 border-r-[3px] border-t-[3px] border-[#FCCF00]" />
              <span className="absolute -bottom-0.5 -left-0.5 h-3.5 w-3.5 border-b-[3px] border-l-[3px] border-[#FCCF00]" />
              <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 border-b-[3px] border-r-[3px] border-[#FCCF00]" />
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3 px-0.5">
            <div className="flex flex-1 min-w-[180px] items-center gap-2.5">
              <ZoomIn className="h-4 w-4 text-[#5A6068] shrink-0" />
              <input
                type="range"
                min={minZoom}
                max={maxZoom}
                step={0.05}
                value={clampedZoom}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setZoom(next);
                  const nextW = natW * baseScale * next;
                  const nextH = natH * baseScale * next;
                  setOffset((o) => clampOffset(o.x, o.y, nextW, nextH));
                }}
                aria-label="Zoom"
                className="flex-1 accent-[#1D2023]"
              />
              <span className="font-mono text-[11px] text-[#5A6068] w-10 text-right shrink-0">
                {clampedZoom.toFixed(1)}x
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {spec.allowFit && (
                <>
                  <button
                    type="button"
                    onClick={() => applyZoomMode("fit")}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D4D0C5] bg-white px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[#1D2023] hover:bg-[#FFF5C2] cursor-pointer"
                    title="Fit entire logo inside frame"
                  >
                    <Minimize2 className="h-3 w-3" /> Fit
                  </button>
                  <button
                    type="button"
                    onClick={() => applyZoomMode("fill")}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D4D0C5] bg-white px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[#1D2023] hover:bg-[#FFF5C2] cursor-pointer"
                    title="Fill frame"
                  >
                    <Maximize2 className="h-3 w-3" /> Fill
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="rounded-md border border-[#D4D0C5] bg-white p-1.5 text-[#5A6068] hover:text-[#1D2023] cursor-pointer"
                title="Reset center and zoom"
                aria-label="Reset center and zoom"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E5E2D9] pt-3">
            <Button type="button" variant="outline" size="sm" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="button" variant="accent" size="sm" onClick={exportCropped}>
              Apply & Upload
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
