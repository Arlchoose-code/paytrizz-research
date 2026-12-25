"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { ShareButtons } from "@/components/public/ShareButtons";
import { cn } from "@/lib/utils/cn";

interface CitationShareCardProps {
  title: string;
  url: string;
  authors: string[];
  year: string;
  publisher?: string;
  bibtex?: string | null;
}

export function CitationShareCard({
  title,
  url,
  authors,
  year,
  publisher = "PayTrizz Research",
  bibtex,
}: CitationShareCardProps) {
  const [tab, setTab] = useState<"bibtex" | "apa" | "ieee">(bibtex ? "bibtex" : "apa");
  const [copied, setCopied] = useState(false);

  const authorList = authors.length > 0 ? authors : [publisher];
  const apaText = `${authorList.join(", ")} (${year}). ${title}. ${publisher}. ${url}`;
  const ieeeText = `${authorList.join(", ")}, "${title}," ${publisher}, ${year}. [Online]. Available: ${url}`;
  const bibText =
    bibtex?.trim() ||
    `@misc{paytrizz_${year}_${title.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 24)},\n  title = {${title}},\n  author = {${authorList.join(" and ")}},\n  year = {${year}},\n  publisher = {${publisher}},\n  url = {${url}}\n}`;

  const activeText = tab === "bibtex" ? bibText : tab === "apa" ? apaText : ieeeText;

  const copyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
      toast.success(label);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="eyebrow-label">Cite & Share</span>
        <ShareButtons title={title} url={url} />
      </div>

      <div className="flex items-center justify-between gap-2 border-b border-[#E5E2D9] pb-2">
        <div className="flex gap-1.5">
          {(["bibtex", "apa", "ieee"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={cn(
                "rounded-full px-3 py-1 font-mono text-[11px] uppercase tracking-wider transition-all active:scale-[0.97] cursor-pointer",
                tab === k
                  ? "bg-[#1D2023] text-[#FCCF00] font-semibold"
                  : "bg-[#F7F6F2] text-[#5A6068] hover:text-[#1D2023] active:text-[#1D2023]"
              )}
            >
              {k}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => copyText(activeText, `${tab.toUpperCase()} citation copied`)}
          className="btn-sweep btn-sweep-yellow inline-flex items-center gap-1.5 rounded-full border border-[#D4D0C5] bg-white px-3 py-1 font-mono text-[11px] text-[#1D2023] cursor-pointer"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>

      <pre className="rounded-xl bg-[#F7F6F2] border border-[#E5E2D9] text-[#1D2023] p-4 font-mono text-xs overflow-x-auto whitespace-pre-wrap break-words">
        <code>{activeText}</code>
      </pre>
    </div>
  );
}
