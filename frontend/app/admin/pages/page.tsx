"use client";

import React, { useEffect, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import { parseJsonSetting } from "@/lib/utils/format";
import type { MediaAsset, PageRecord, PageSection, SEOSetting } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/card";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import { ImagePickerDialog } from "@/components/shared/ImagePickerDialog";

export default function AdminPagesSEOPage() {
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [pageDetail, setPageDetail] = useState<PageRecord | null>(null);
  const [pageTitle, setPageTitle] = useState("");
  const [pageActive, setPageActive] = useState(true);
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDesc, setSeoDesc] = useState("");
  const [robotsIndex, setRobotsIndex] = useState(true);
  const [ogMedia, setOgMedia] = useState<MediaAsset | null>(null);
  const [sections, setSections] = useState<Array<PageSection & { parsed: Record<string, string> }>>([]);
  const [saving, setSaving] = useState(false);

  const loadList = async () => {
    const res = await apiFetch("/api/admin/pages");
    const list = unwrapList<PageRecord>(res.data);
    setPages(list);
    if (list.length > 0 && !selectedId) {
      setSelectedId(list[0].id);
    }
  };

  useEffect(() => {
    void loadList().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    apiFetch<PageRecord>(`/api/admin/pages/${selectedId}`)
      .then((res) => {
        const p = res.data;
        if (!p) return;
        setPageDetail(p);
        setPageTitle(p.title || "");
        setPageActive(p.is_active);
        const s: SEOSetting | null | undefined = p.seo_setting;
        setSeoTitle(s?.title || p.title || "");
        setSeoDesc(s?.description || "");
        setRobotsIndex(s ? s.robots_index : true);
        setOgMedia(s?.og_media || null);
        const ordered = [...(p.sections || [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
        setSections(
          ordered.map((sec) => {
            const raw =
              typeof sec.content_json === "string"
                ? parseJsonSetting<Record<string, unknown>>(sec.content_json, {})
                : (sec.content_json as Record<string, unknown> | null) || {};
            const parsed: Record<string, string> = {};
            for (const [k, v] of Object.entries(raw)) parsed[k] = String(v ?? "");
            return { ...sec, parsed };
          })
        );
      })
      .catch(() => {});
  }, [selectedId]);

  const moveSection = async (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (!pageDetail || nextIdx < 0 || nextIdx >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setSections(copy);
    try {
      await apiFetch(`/api/admin/pages/${pageDetail.id}/reorder-sections`, {
        method: "POST",
        body: JSON.stringify({ section_ids: copy.map((s) => s.id) }),
      });
      toast.success("Section order saved");
    } catch {
      toast.error("Could not reorder sections");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pageDetail) return;
    setSaving(true);
    try {
      await apiFetch(`/api/admin/pages/${pageDetail.id}`, {
        method: "PUT",
        body: JSON.stringify({ title: pageTitle, is_active: pageActive }),
      });
      await apiFetch(`/api/admin/seo/${encodeURIComponent(pageDetail.key)}`, {
        method: "PUT",
        body: JSON.stringify({
          title: seoTitle,
          description: seoDesc,
          robots_index: robotsIndex,
          og_media_id: ogMedia?.id || null,
          clear_og: !ogMedia,
        }),
      });
      for (const sec of sections) {
        await apiFetch(`/api/admin/pages/sections/${sec.id}`, {
          method: "PUT",
          body: JSON.stringify({
            title: sec.title,
            content_json: sec.parsed,
            is_active: sec.is_active,
          }),
        });
      }
      toast.success(`Saved "${pageDetail.key}", sections & SEO`);
      await loadList();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const updateSecField = (idx: number, field: string, value: string) => {
    const copy = [...sections];
    copy[idx] = { ...copy[idx], parsed: { ...copy[idx].parsed, [field]: value } };
    setSections(copy);
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow-label mb-1 block">Single-Source CMS</span>
        <h1 className="font-serif text-3xl text-[#1D2023]">Pages, Sections & SEO</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-3 rounded-xl border border-[#E5E2D9] bg-white p-3 space-y-1">
          {pages.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm cursor-pointer transition-colors ${
                selectedId === p.id ? "bg-[#FCCF00] text-[#1D2023] font-semibold" : "hover:bg-[#F7F6F2]"
              }`}
            >
              <span>{p.title}</span>
              <span className="font-mono text-[10px] opacity-60">{p.key}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleSave} className="lg:col-span-9 space-y-6">
          <div className="rounded-xl border border-[#E5E2D9] bg-white p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E5E2D9] pb-3">
              <div>
                <span className="font-mono text-xs uppercase text-[#5A6068]">Key: {pageDetail?.key}</span>
                <h2 className="font-serif text-2xl text-[#1D2023]">{pageTitle}</h2>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span>Active</span>
                <Switch checked={pageActive} onCheckedChange={setPageActive} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label>Page Heading</Label><Input value={pageTitle} onChange={(e) => setPageTitle(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>SEO Title</Label><Input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} /></div>
            </div>

            <div className="space-y-1.5"><Label>Meta Description</Label><Textarea value={seoDesc} onChange={(e) => setSeoDesc(e.target.value)} rows={2} /></div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div className="space-y-1.5">
                <Label>OpenGraph Image</Label>
                <ImagePickerDialog
                  label="OG Image"
                  endpoint="/api/admin/media"
                  module="page"
                  cropPreset="og"
                  mediaId={ogMedia?.id || null}
                  previewUrl={ogMedia?.path_thumb || ogMedia?.path_original}
                  onChange={setOgMedia}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3">
                <div>
                  <div className="text-sm font-medium text-[#1D2023]">Search Engine Indexing</div>
                  <div className="text-xs text-[#5A6068]">Allow crawlers to index this page.</div>
                </div>
                <Switch checked={robotsIndex} onCheckedChange={setRobotsIndex} />
              </div>
            </div>
          </div>

          {sections.map((sec, idx) => (
            <div key={sec.id} className="rounded-xl border border-[#E5E2D9] bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2D9] pb-3">
                <span className="font-mono text-xs uppercase text-[#5A6068]">
                  Section: {sec.key} ({sec.type})
                </span>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span>Visible</span>
                    <Switch
                      checked={sec.is_active}
                      onCheckedChange={(checked) => {
                        const copy = [...sections];
                        copy[idx] = { ...copy[idx], is_active: checked };
                        setSections(copy);
                      }}
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <Button type="button" size="icon" variant="outline" className="h-7 w-7" disabled={idx === 0} onClick={() => moveSection(idx, -1)} aria-label="Move up">
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button type="button" size="icon" variant="outline" className="h-7 w-7" disabled={idx === sections.length - 1} onClick={() => moveSection(idx, 1)} aria-label="Move down">
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Section Title</Label>
                <Input
                  value={sec.title || ""}
                  onChange={(e) => {
                    const copy = [...sections];
                    copy[idx] = { ...copy[idx], title: e.target.value };
                    setSections(copy);
                  }}
                />
              </div>

              {Object.keys(sec.parsed)
                .filter((field) => !(sec.key === "manifesto" && (field === "image_url" || field === "image_caption")))
                .map((field) => {
                  const isRich = sec.type === "richtext" && field === "body";
                  if (isRich) {
                    return (
                      <div key={field} className="space-y-1.5">
                        <Label>{field}</Label>
                        <RichTextEditor value={sec.parsed[field]} onChange={(html) => updateSecField(idx, field, html)} minHeight={200} />
                      </div>
                    );
                  }
                  return (
                    <div key={field} className="space-y-1.5">
                      <Label>{field.replace(/_/g, " ")}</Label>
                      {sec.parsed[field].length > 90 ? (
                        <Textarea value={sec.parsed[field]} onChange={(e) => updateSecField(idx, field, e.target.value)} rows={3} />
                      ) : (
                        <Input value={sec.parsed[field]} onChange={(e) => updateSecField(idx, field, e.target.value)} />
                      )}
                    </div>
                  );
                })}

              {sec.key === "manifesto" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#E5E2D9]">
                  <div className="space-y-2">
                    <Label>Thesis Editorial Visual (4:3)</Label>
                    <ImagePickerDialog
                      label="Thesis Editorial Visual (4:3)"
                      endpoint="/api/admin/media"
                      module="page"
                      cropPreset="editorial"
                      mediaId={null}
                      previewUrl={sec.parsed.image_url || "/images/thesis-editorial.jpg"}
                      onChange={(m) =>
                        updateSecField(idx, "image_url", m ? m.path_medium || m.path_original || "" : "")
                      }
                    />
                    {sec.parsed.image_url ? (
                      <button
                        type="button"
                        onClick={() => updateSecField(idx, "image_url", "")}
                        className="text-xs text-[#5A6068] underline underline-offset-2 hover:text-[#1D2023] cursor-pointer"
                      >
                        Reset to default editorial visual
                      </button>
                    ) : (
                      <p className="text-[11px] text-[#5A6068]">
                        Using default built-in 4:3 editorial visual.
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label>Image Caption</Label>
                    <Input
                      value={sec.parsed.image_caption || ""}
                      placeholder="FIG 01 · RESEARCH TO PRODUCTION"
                      onChange={(e) => updateSecField(idx, "image_caption", e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          ))}

          <div className="flex justify-end">
            <Button type="submit" variant="accent" disabled={saving || !pageDetail}>
              {saving ? "Saving..." : "Save Page, Sections & SEO"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
