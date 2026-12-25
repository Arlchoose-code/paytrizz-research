"use client";

import React, { useState } from "react";
import { ZoomIn } from "lucide-react";
import { ArticleLightbox } from "./ArticleLightbox";

export function ZoomableImage({
  src,
  alt,
  caption,
  className = "w-full max-h-[480px] object-cover",
}: {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group relative block w-full rounded-2xl overflow-hidden border border-[#E5E2D9] bg-[#1D2023] cursor-zoom-in text-left"
        aria-label={`Zoom image: ${alt}`}
      >
        <img src={src} alt={alt} className={`${className} transition-transform duration-500 group-hover:scale-[1.015]`} />
        <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-[#1D2023]/75 px-2.5 py-1 font-mono text-[10px] text-white backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity">
          <ZoomIn className="h-3 w-3 text-[#FCCF00]" /> Zoom
        </span>
      </button>
      <ArticleLightbox
        slides={[{ src, alt, caption }]}
        index={open ? 0 : null}
        onClose={() => setOpen(false)}
        onChangeIndex={() => {}}
      />
    </>
  );
}
