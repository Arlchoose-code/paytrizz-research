"use client";

import React, { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { toast } from "sonner";
import { SocialIcon } from "@/components/shared/SocialIcon";

interface ShareButtonsProps {
  title: string;
  url: string;
}

export function ShareButtons({ title, url }: ShareButtonsProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success("Link copied");
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      toast.error("Could not copy link");
    }
  };

  const shareFacebook = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(title)}`;
  const shareX = `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`;
  const shareLinkedIn = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(`${title}\n\n${url}`)}`;
  const shareThreads = `https://www.threads.net/intent/post?text=${encodeURIComponent(`${title} ${url}`)}`;

  const pillClass =
    "inline-flex items-center gap-1.5 rounded-full border border-[#D4D0C5] bg-[#FAFAF7] px-3 py-1 text-xs font-medium text-[#1D2023] hover:border-[#1D2023] hover:bg-[#FFFDF0] transition-colors cursor-pointer";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={handleCopy} className={pillClass}>
        {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Share2 className="h-3.5 w-3.5" />}
        {copiedLink ? "Copied" : "Copy Link"}
      </button>
      <a
        href={shareFacebook}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on Facebook"
        className={pillClass}
      >
        <SocialIcon platform="facebook" className="h-3.5 w-3.5" /> Facebook
      </a>
      <a
        href={shareX}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on X"
        className={pillClass}
      >
        <SocialIcon platform="x" className="h-3 w-3" /> X
      </a>
      <a
        href={shareLinkedIn}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on LinkedIn"
        className={pillClass}
      >
        <SocialIcon platform="linkedin" className="h-3.5 w-3.5" /> LinkedIn
      </a>
      <a
        href={shareThreads}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on Threads"
        className={pillClass}
      >
        <SocialIcon platform="threads" className="h-3.5 w-3.5" /> Threads
      </a>
    </div>
  );
}

export function ShareBarCard({
  title,
  url,
  label = "Share",
}: {
  title: string;
  url: string;
  label?: string;
}) {
  return (
    <div className="rounded-2xl border border-[#E5E2D9] bg-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-3">
      <span className="eyebrow-label">{label}</span>
      <ShareButtons title={title} url={url} />
    </div>
  );
}
