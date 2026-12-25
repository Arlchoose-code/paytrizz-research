"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export interface LightboxSlide {
  src: string;
  alt: string;
  caption?: string;
}

interface ArticleLightboxProps {
  slides: LightboxSlide[];
  index: number | null;
  onClose: () => void;
  onChangeIndex: (next: number) => void;
}

export function ArticleLightbox({
  slides,
  index,
  onClose,
  onChangeIndex,
}: ArticleLightboxProps) {
  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && slides.length > 1) {
        onChangeIndex((index + 1) % slides.length);
      }
      if (e.key === "ArrowLeft" && slides.length > 1) {
        onChangeIndex((index - 1 + slides.length) % slides.length);
      }
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [index, slides.length, onClose, onChangeIndex]);

  if (index === null || !slides[index]) return null;
  const slide = slides[index];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#141619]/92 backdrop-blur-sm p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={slide.alt}
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close image preview"
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 transition-colors cursor-pointer"
      >
        <X className="h-5 w-5" />
      </button>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((index - 1 + slides.length) % slides.length);
            }}
            aria-label="Previous image"
            className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((index + 1) % slides.length);
            }}
            aria-label="Next image"
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}

      <div className="max-w-5xl max-h-[82vh] flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
        <img
          src={slide.src}
          alt={slide.alt}
          className="max-h-[76vh] w-auto max-w-full rounded-xl object-contain shadow-2xl"
        />
        {(slide.caption || slides.length > 1) && (
          <div className="text-center text-xs text-white/80 space-x-2">
            {slide.caption && <span>{slide.caption}</span>}
            {slides.length > 1 && (
              <span className="font-mono text-white/50">
                ({index + 1}/{slides.length})
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function ZoomableGallery({
  slides,
  className = "",
}: {
  slides: LightboxSlide[];
  className?: string;
}) {
  const [idx, setIdx] = useState<number | null>(null);
  if (slides.length === 0) return null;

  return (
    <>
      <div className={className}>
        {slides.map((s, i) => (
          <button
            key={`${s.src}-${i}`}
            type="button"
            onClick={() => setIdx(i)}
            className="group block w-full overflow-hidden rounded-xl border border-[#E5E2D9] bg-white text-left cursor-zoom-in"
          >
            <img
              src={s.src}
              alt={s.alt}
              className="w-full aspect-[16/10] object-cover group-hover:scale-[1.02] transition-transform duration-300"
            />
            {s.caption && (
              <div className="px-4 py-2 text-xs text-[#5A6068]">{s.caption}</div>
            )}
          </button>
        ))}
      </div>
      <ArticleLightbox slides={slides} index={idx} onClose={() => setIdx(null)} onChangeIndex={setIdx} />
    </>
  );
}
