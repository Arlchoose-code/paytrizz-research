"use client";

import React, { useEffect, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import { parseJsonSetting } from "@/lib/utils/format";
import type { AIModel, BenchmarkMetric, Contributor, MediaAsset, PaginatedData } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import { ContributorsPicker } from "@/components/shared/ContributorsPicker";
import { InlineTaxonomyPicker } from "@/components/shared/InlineTaxonomyPicker";
import { ImagePickerDialog } from "@/components/shared/ImagePickerDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Pagination } from "@/components/shared/Pagination";
import { useDraftAutosave, clearDraftAutosave, loadDraftAutosave } from "@/hooks/useDraftAutosave";

export default function AdminModelsPage() {
  const [data, setData] = useState<PaginatedData<AIModel> | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AIModel | null>(null);
  const [delTarget, setDelTarget] = useState<AIModel | null>(null);

  const [name, setName] = useState("");
  const [version, setVersion] = useState("v1.0");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [paramsLabel, setParamsLabel] = useState("");
  const [sizeLabel, setSizeLabel] = useState("");
  const [contextLabel, setContextLabel] = useState("");
  const [license, setLicense] = useState("Apache-2.0");
  const [hfUrl, setHfUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [paperUrl, setPaperUrl] = useState("");
  const [installSnippet, setInstallSnippet] = useState("");
  const [bibtex, setBibtex] = useState("");
  const [status, setStatus] = useState("draft");
  const [scheduledPublishAt, setScheduledPublishAt] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [releaseDate, setReleaseDate] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [benchmarks, setBenchmarks] = useState<Array<{ metric: string; score: string; baseline: string }>>([]);
  const [specs, setSpecs] = useState<Array<{ label: string; value: string }>>([]);
  const [cover, setCover] = useState<MediaAsset | null>(null);
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [saving, setSaving] = useState(false);

  const draftKey = editing ? `paytrizz:draft:model:${editing.id}` : "paytrizz:draft:model:new";
  useDraftAutosave({
    storageKey: draftKey,
    enabled: open && !saving,
    dirty: Boolean(name.trim() || summary.trim() || content.trim()),
    data: { name, version, summary, content },
  });

  const load = async (p = page, q = search, st = statusFilter) => {
    const params = new URLSearchParams({ page: String(p), per_page: "12" });
    if (q.trim()) params.set("search", q.trim());
    if (st !== "all") params.set("status", st);
    const res = await apiFetch<PaginatedData<AIModel>>(`/api/admin/models?${params.toString()}`);
    setData(res.data || null);
  };

  useEffect(() => {
    void load(page, search, statusFilter).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter]);

  const items = data?.data || [];

  const openNew = () => {
    setEditing(null);
    const saved = loadDraftAutosave<{ name?: string; version?: string; summary?: string; content?: string }>("paytrizz:draft:model:new");
    setName(saved?.data?.name || "");
    setVersion(saved?.data?.version || "v1.0");
    setSummary(saved?.data?.summary || "");
    setContent(saved?.data?.content || "");
    if (saved?.data?.name || saved?.data?.summary) {
      toast.info("Restored unsaved model draft");
    }
    setParamsLabel("");
    setSizeLabel("");
    setContextLabel("");
    setLicense("Apache-2.0");
    setHfUrl("");
    setGithubUrl("");
    setDemoUrl("");
    setPaperUrl("");
    setInstallSnippet("");
    setBibtex("");
    setStatus("draft");
    setScheduledPublishAt("");
    setReviewNote("");
    setReleaseDate("");
    setCategoryId("");
    setTagIds([]);
    setIsFeatured(false);
    setBenchmarks([]);
    setSpecs([]);
    setCover(null);
    setContributors([]);
    setOpen(true);
  };

  const openEdit = (m: AIModel) => {
    setEditing(m);
    setName(m.name);
    setVersion(m.version || "");
    setSummary(m.summary || "");
    setContent(m.content || "");
    setParamsLabel(m.params_label || "");
    setSizeLabel(m.size_label || "");
    setContextLabel(m.context_label || "");
    setLicense(m.license || "");
    setHfUrl(m.hf_url || "");
    setGithubUrl(m.github_url || "");
    setDemoUrl(m.demo_url || "");
    setPaperUrl(m.paper_url || "");
    setInstallSnippet(m.install_snippet || "");
    setBibtex(m.bibtex || "");
    setStatus(m.status);
    setScheduledPublishAt(m.scheduled_publish_at ? m.scheduled_publish_at.slice(0, 16) : "");
    setReviewNote(m.review_note || "");
    setReleaseDate(m.release_date ? m.release_date.slice(0, 10) : "");
    setCategoryId(m.category_id ? String(m.category_id) : "");
    setTagIds((m.tags || []).map((t) => t.id));
    setIsFeatured(m.is_featured);
    const bmRaw: BenchmarkMetric[] = Array.isArray(m.benchmarks_json)
      ? m.benchmarks_json
      : parseJsonSetting<BenchmarkMetric[]>(m.benchmarks_json as string, []);
    setBenchmarks(bmRaw.map((b) => ({ metric: b.metric || b.benchmark || b.name || "", score: String(b.score ?? ""), baseline: b.baseline !== undefined ? String(b.baseline) : "" })));
    const spRaw = Array.isArray(m.specs_json)
      ? (m.specs_json as Array<{ label: string; value: string }>)
      : parseJsonSetting<Array<{ label: string; value: string }>>(m.specs_json as string, []);
    setSpecs(Array.isArray(spRaw) ? spRaw : []);
    setCover(m.cover_media || null);
    setContributors(m.contributors || []);
    setOpen(true);
  };

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    const payload = {
      name,
      version,
      summary,
      content: content || "<p>Model release notes.</p>",
      params_label: paramsLabel,
      size_label: sizeLabel,
      context_label: contextLabel,
      license,
      hf_url: hfUrl,
      github_url: githubUrl,
      demo_url: demoUrl,
      paper_url: paperUrl,
      install_snippet: installSnippet,
      bibtex,
      status,
      scheduled_publish_at: status === "draft" ? scheduledPublishAt : "",
      review_note: reviewNote,
      release_date: editing ? releaseDate || "" : releaseDate || null,
      category_id: categoryId ? Number(categoryId) : editing ? 0 : null,
      tag_ids: tagIds,
      is_featured: isFeatured,
      cover_media_id: cover?.id || null,
      clear_cover: !cover,
      benchmarks_json: benchmarks
        .filter((b) => b.metric.trim())
        .map((b) => ({
          metric: b.metric.trim(),
          score: Number(b.score) || 0,
          ...(b.baseline !== "" ? { baseline: Number(b.baseline) || 0 } : {}),
        })),
      specs_json: specs.filter((s) => s.label.trim() && s.value.trim()),
      contributors: contributors.map((c, i) => ({
        member_id: c.member_id,
        role_label: c.role_label,
        sort_order: i + 1,
      })),
    };
    try {
      if (editing) {
        await apiFetch(`/api/admin/models/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast.success("Model updated");
      } else {
        await apiFetch("/api/admin/models", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Model created");
      }
      clearDraftAutosave(draftKey);
      setOpen(false);
      await load(page, search);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save model");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Open-Weight Catalog</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">AI Models</h1>
        </div>
        <Button variant="accent" onClick={openNew}><Plus className="h-4 w-4" /> New Model</Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {["all", "draft", "pending", "published", "rejected"].map((st) => (
            <Button key={st} size="sm" variant={statusFilter === st ? "default" : "outline"} onClick={() => { setPage(1); setStatusFilter(st); }} className="capitalize">
              {st}
            </Button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); void load(1, search, statusFilter); }} className="flex gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search models..." className="pl-9" />
          </div>
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </div>

      <div className="rounded-xl border border-[#E5E2D9] bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
            <tr>
              <th className="px-4 py-3 text-left">Model</th>
              <th className="px-4 py-3 text-left">Specs</th>
              <th className="px-4 py-3 text-left">Contributors</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E2D9]">
            {items.map((m) => (
              <tr key={m.id} className="hover:bg-[#FAFAF7]">
                <td className="px-4 py-3">
                  <div className="font-medium text-[#1D2023]">{m.name}</div>
                  <div className="font-mono text-xs text-[#5A6068]">{m.version} · {m.slug}</div>
                </td>
                <td className="px-4 py-3 text-xs text-[#5A6068]">{[m.params_label, m.license].filter(Boolean).join(" · ") || "-"}</td>
                <td className="px-4 py-3 text-xs text-[#2A2E33]">
                  {m.contributors && m.contributors.length > 0 ? (
                    <>
                      {m.contributors.slice(0, 2).map((c) => c.member?.name || `#${c.member_id}`).join(", ")}
                      {m.contributors.length > 2 ? ` +${m.contributors.length - 2}` : ""}
                    </>
                  ) : (
                    <span className="text-[#8E939A]">None</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={m.status === "published" ? "success" : m.status === "pending" ? "warning" : "soft"}>{m.status}</Badge>
                    {m.status === "draft" && m.scheduled_publish_at && (
                      <Badge variant="accent">Scheduled</Badge>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                  <Button size="sm" variant="outline" onClick={() => openEdit(m)}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDelTarget(m)}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && (
        <Pagination currentPage={data.current_page} lastPage={data.last_page} total={data.total} perPage={data.per_page} onPageChange={setPage} />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader><DialogTitle>{editing ? `Edit ${editing.name}` : "Add New AI Model"}</DialogTitle></DialogHeader>
          <form onSubmit={(e) => e.preventDefault()} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5"><Label>Model Name *</Label><Input required value={name} onChange={(e) => setName(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Version</Label><Input value={version} onChange={(e) => setVersion(e.target.value)} /></div>
            </div>
            <div className="space-y-1.5"><Label>Summary *</Label><Textarea required minLength={5} value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} /></div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5"><Label>Params</Label><Input value={paramsLabel} onChange={(e) => setParamsLabel(e.target.value)} placeholder="Compact LLM" /></div>
              <div className="space-y-1.5"><Label>Weights Size</Label><Input value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} placeholder="GGUF Q4_K_M" /></div>
              <div className="space-y-1.5"><Label>Context</Label><Input value={contextLabel} onChange={(e) => setContextLabel(e.target.value)} placeholder="32K tokens" /></div>
              <div className="space-y-1.5"><Label>License</Label><Input value={license} onChange={(e) => setLicense(e.target.value)} placeholder="Apache-2.0" /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Hugging Face URL</Label><Input value={hfUrl} onChange={(e) => setHfUrl(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>GitHub URL</Label><Input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Demo URL</Label><Input value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Paper URL</Label><Input value={paperUrl} onChange={(e) => setPaperUrl(e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm">
                  <option value="draft">Draft</option>
                  <option value="pending">Pending Review</option>
                  <option value="published">Published</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Release Date</Label>
                <Input type="date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} />
              </div>
              <label className="flex items-center justify-between rounded-lg border border-[#E5E2D9] px-3 h-10 text-sm">
                <span>Featured on Home</span>
                <Switch checked={isFeatured} onCheckedChange={setIsFeatured} />
              </label>
            </div>
            {status === "draft" && (
              <div className="space-y-1.5 max-w-sm">
                <Label>Schedule Auto-Publish (Optional)</Label>
                <Input
                  type="datetime-local"
                  value={scheduledPublishAt}
                  onChange={(e) => setScheduledPublishAt(e.target.value)}
                />
                <p className="text-[11px] text-[#8A8F98]">Worker publishes this draft automatically when the scheduled time arrives.</p>
              </div>
            )}
            {(status === "rejected" || reviewNote) && (
              <div className="space-y-1.5">
                <Label>Review Note</Label>
                <Input value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder="Reason for rejection or feedback for member..." />
              </div>
            )}
            <InlineTaxonomyPicker
              scope="model"
              mode="admin"
              categoryId={categoryId}
              onCategoryChange={setCategoryId}
              selectedTagIds={tagIds}
              onTagsChange={setTagIds}
            />
            <div className="space-y-1.5">
              <Label>Cover Image</Label>
              <ImagePickerDialog module="model" mediaId={cover?.id || null} previewUrl={cover?.path_thumb || cover?.path_original} onChange={setCover} />
            </div>

            {/* Benchmarks editor */}
            <div className="space-y-2 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4">
              <div className="flex items-center justify-between">
                <Label>Evaluation Benchmarks</Label>
                <Button type="button" size="sm" variant="outline" onClick={() => setBenchmarks([...benchmarks, { metric: "", score: "", baseline: "" }])}>+ Add Row</Button>
              </div>
              {benchmarks.map((b, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <Input className="col-span-5" placeholder="Metric name" value={b.metric} onChange={(e) => { const c = [...benchmarks]; c[i].metric = e.target.value; setBenchmarks(c); }} />
                  <Input className="col-span-3" type="number" step="0.1" placeholder="Score" value={b.score} onChange={(e) => { const c = [...benchmarks]; c[i].score = e.target.value; setBenchmarks(c); }} />
                  <Input className="col-span-3" type="number" step="0.1" placeholder="Baseline" value={b.baseline} onChange={(e) => { const c = [...benchmarks]; c[i].baseline = e.target.value; setBenchmarks(c); }} />
                  <Button type="button" size="icon" variant="ghost" className="col-span-1" onClick={() => setBenchmarks(benchmarks.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
                </div>
              ))}
            </div>

            {/* Specs editor */}
            <div className="space-y-2 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4">
              <div className="flex items-center justify-between">
                <Label>Technical Specifications</Label>
                <Button type="button" size="sm" variant="outline" onClick={() => setSpecs([...specs, { label: "", value: "" }])}>+ Add Spec</Button>
              </div>
              {specs.map((s, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <Input className="col-span-5" placeholder="Label" value={s.label} onChange={(e) => { const c = [...specs]; c[i].label = e.target.value; setSpecs(c); }} />
                  <Input className="col-span-6" placeholder="Value" value={s.value} onChange={(e) => { const c = [...specs]; c[i].value = e.target.value; setSpecs(c); }} />
                  <Button type="button" size="icon" variant="ghost" className="col-span-1" onClick={() => setSpecs(specs.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
                </div>
              ))}
            </div>

            <ContributorsPicker value={contributors} onChange={setContributors} label="Assigned Model Authors" />
            <div className="space-y-1.5">
              <Label>Model Card Details (TipTap Write | Preview)</Label>
              <RichTextEditor value={content} onChange={setContent} placeholder="Write architecture notes, training methodology, and usage..." />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>CLI Snippet</Label><Textarea value={installSnippet} onChange={(e) => setInstallSnippet(e.target.value)} rows={3} /></div>
              <div className="space-y-1.5"><Label>BibTeX</Label><Textarea value={bibtex} onChange={(e) => setBibtex(e.target.value)} rows={3} /></div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button
                type="button"
                variant="accent"
                disabled={saving}
                onClick={(e) => {
                  const form = e.currentTarget.form;
                  if (form && !form.reportValidity()) return;
                  void save();
                }}
              >
                {saving ? "Saving..." : "Save Model"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(delTarget)}
        onOpenChange={() => setDelTarget(null)}
        title="Delete Model"
        description={`Delete ${delTarget?.name}?`}
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!delTarget) return;
          await apiFetch(`/api/admin/models/${delTarget.id}`, { method: "DELETE" });
          toast.success("Model deleted");
          setDelTarget(null);
          await load(page, search);
        }}
      />
    </div>
  );
}
