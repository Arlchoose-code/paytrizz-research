"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import { useAuth } from "@/hooks/useAuth";
import { parseJsonSetting } from "@/lib/utils/format";
import type {
  AIModel,
  BenchmarkMetric,
  Contributor,
  MediaAsset,
  Publication,
  WorkProject,
  WorkProjectImage,
} from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import { ImagePickerDialog } from "@/components/shared/ImagePickerDialog";
import { GalleryPickerDialog } from "@/components/shared/GalleryPickerDialog";
import { InlineTaxonomyPicker } from "@/components/shared/InlineTaxonomyPicker";
import { ContributorsPicker } from "@/components/shared/ContributorsPicker";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Pagination } from "@/components/shared/Pagination";
import { useDraftAutosave, clearDraftAutosave, loadDraftAutosave } from "@/hooks/useDraftAutosave";

const CONTENT_PER_PAGE = 10;

const KIND_LABELS: Record<"models" | "work" | "publications", string> = {
  publications: "Publication",
  models: "AI Model",
  work: "Work Project",
};

const KIND_MODULES: Record<"models" | "work" | "publications", "model" | "work" | "publication"> = {
  publications: "publication",
  models: "model",
  work: "work",
};

export default function PortalContentPage() {
  const { user } = useAuth();
  const [kind, setKind] = useState<"models" | "work" | "publications">("publications");
  const [pubFilter, setPubFilter] = useState<"all" | "research" | "newsroom">("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Array<AIModel | WorkProject | Publication>>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AIModel | WorkProject | Publication | null>(null);
  const [delTarget, setDelTarget] = useState<AIModel | WorkProject | Publication | null>(null);

  // Common
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [cover, setCover] = useState<MediaAsset | null>(null);
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [submitForReview, setSubmitForReview] = useState(false);

  // Publication
  const [pubType, setPubType] = useState<"research" | "newsroom">("research");
  const [paperUrl, setPaperUrl] = useState("");
  const [codeUrl, setCodeUrl] = useState("");
  const [bibtex, setBibtex] = useState("");

  // Model
  const [version, setVersion] = useState("v1.0");
  const [paramsLabel, setParamsLabel] = useState("");
  const [sizeLabel, setSizeLabel] = useState("");
  const [contextLabel, setContextLabel] = useState("");
  const [license, setLicense] = useState("Apache-2.0");
  const [releaseDate, setReleaseDate] = useState("");
  const [hfUrl, setHfUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [installSnippet, setInstallSnippet] = useState("");
  const [benchmarks, setBenchmarks] = useState<Array<{ metric: string; score: string; baseline: string }>>([]);
  const [specs, setSpecs] = useState<Array<{ label: string; value: string }>>([]);

  // Work
  const [clientName, setClientName] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [startedAt, setStartedAt] = useState("");
  const [completedAt, setCompletedAt] = useState("");
  const [isCaseStudy, setIsCaseStudy] = useState(true);
  const [challenge, setChallenge] = useState("");
  const [solution, setSolution] = useState("");
  const [result, setResult] = useState("");
  const [gallery, setGallery] = useState<WorkProjectImage[]>([]);

  const draftKey = editing ? `paytrizz:portal:${kind}:${editing.id}` : `paytrizz:portal:${kind}:new`;
  useDraftAutosave({
    storageKey: draftKey,
    enabled: open,
    dirty: Boolean(title.trim() || excerpt.trim() || content.trim()),
    data: { title, excerpt, content },
  });

  const load = async (k: string, pf = pubFilter) => {
    const qs = k === "publications" && pf !== "all" ? `?type=${pf}&per_page=50` : "?per_page=50";
    const res = await apiFetch(`/api/portal/${k}${qs}`);
    setItems(unwrapList<AIModel | WorkProject | Publication>(res.data));
  };

  useEffect(() => {
    void load(kind, pubFilter).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, pubFilter]);

  const openNew = () => {
    setEditing(null);
    const saved = loadDraftAutosave<{ title?: string; excerpt?: string; content?: string }>(`paytrizz:portal:${kind}:new`);
    setTitle(saved?.data?.title || "");
    setExcerpt(saved?.data?.excerpt || "");
    setContent(saved?.data?.content || "");
    if (saved?.data?.title || saved?.data?.excerpt) {
      toast.info("Restored unsaved draft");
    }
    setCategoryId("");
    setTagIds([]);
    setCover(null);
    setContributors([]);
    setSubmitForReview(false);
    setPubType("research");
    setPaperUrl("");
    setCodeUrl("");
    setBibtex("");
    setVersion("v1.0");
    setParamsLabel("");
    setSizeLabel("");
    setContextLabel("");
    setLicense("Apache-2.0");
    setReleaseDate("");
    setHfUrl("");
    setGithubUrl("");
    setDemoUrl("");
    setInstallSnippet("");
    setBenchmarks([]);
    setSpecs([]);
    setClientName("");
    setProjectUrl("");
    setRepoUrl("");
    setStartedAt("");
    setCompletedAt("");
    setIsCaseStudy(true);
    setChallenge("");
    setSolution("");
    setResult("");
    setGallery([]);
    setOpen(true);
  };

  const openEdit = (item: AIModel | WorkProject | Publication) => {
    setEditing(item);
    setTitle("name" in item ? item.name : item.title);
    setExcerpt(("summary" in item ? item.summary : "excerpt" in item ? item.excerpt : "") || "");
    setContent(item.content || "");
    setCategoryId(item.category_id ? String(item.category_id) : "");
    setTagIds((item.tags || []).map((t) => t.id));
    setCover(item.cover_media || null);
    setContributors(item.contributors || []);
    setSubmitForReview(item.status === "pending");

    if (kind === "models") {
      const m = item as AIModel;
      setVersion(m.version || "");
      setParamsLabel(m.params_label || "");
      setSizeLabel(m.size_label || "");
      setContextLabel(m.context_label || "");
      setLicense(m.license || "");
      setReleaseDate(m.release_date ? m.release_date.slice(0, 10) : "");
      setHfUrl(m.hf_url || "");
      setGithubUrl(m.github_url || "");
      setDemoUrl(m.demo_url || "");
      setPaperUrl(m.paper_url || "");
      setInstallSnippet(m.install_snippet || "");
      setBibtex(m.bibtex || "");
      const bmRaw: BenchmarkMetric[] = Array.isArray(m.benchmarks_json)
        ? m.benchmarks_json
        : parseJsonSetting<BenchmarkMetric[]>(m.benchmarks_json as string, []);
      setBenchmarks(bmRaw.map((b) => ({ metric: b.metric || b.benchmark || b.name || "", score: String(b.score ?? ""), baseline: b.baseline !== undefined ? String(b.baseline) : "" })));
      const spRaw = Array.isArray(m.specs_json)
        ? (m.specs_json as Array<{ label: string; value: string }>)
        : parseJsonSetting<Array<{ label: string; value: string }>>(m.specs_json as string, []);
      setSpecs(Array.isArray(spRaw) ? spRaw : []);
    } else if (kind === "work") {
      const w = item as WorkProject;
      setClientName(w.client_name || "");
      setProjectUrl(w.project_url || "");
      setRepoUrl(w.repo_url || "");
      setStartedAt(w.started_at ? w.started_at.slice(0, 10) : "");
      setCompletedAt(w.completed_at ? w.completed_at.slice(0, 10) : "");
      setIsCaseStudy(w.is_case_study !== false);
      setChallenge(w.challenge || "");
      setSolution(w.solution || "");
      setResult(w.result || "");
      setGallery(w.images || []);
    } else {
      const p = item as Publication;
      setPubType(p.type);
      setPaperUrl(p.paper_url || "");
      setCodeUrl(p.code_url || "");
      setBibtex(p.bibtex || "");
    }
    setOpen(true);
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const st = submitForReview ? "pending" : "draft";
    const safeContent = content || "<p>Draft content.</p>";
    const contribPayload = contributors.map((c, i) => ({
      member_id: c.member_id,
      role_label: c.role_label,
      sort_order: i,
    }));

    const body =
      kind === "models"
        ? {
            name: title,
            version,
            summary: excerpt,
            content: safeContent,
            status: st,
            cover_media_id: cover?.id || null,
            clear_cover: !cover,
            category_id: categoryId ? Number(categoryId) : editing ? 0 : null,
            tag_ids: tagIds,
            params_label: paramsLabel,
            size_label: sizeLabel,
            context_label: contextLabel,
            license,
            release_date: editing ? releaseDate || "" : releaseDate || null,
            hf_url: hfUrl,
            github_url: githubUrl,
            demo_url: demoUrl,
            paper_url: paperUrl,
            install_snippet: installSnippet,
            bibtex,
            benchmarks_json: benchmarks
              .filter((b) => b.metric.trim())
              .map((b) => ({
                metric: b.metric.trim(),
                score: Number(b.score) || 0,
                ...(b.baseline !== "" ? { baseline: Number(b.baseline) || 0 } : {}),
              })),
            specs_json: specs.filter((s) => s.label.trim() && s.value.trim()),
            contributors: contribPayload,
          }
        : kind === "work"
        ? {
            title,
            excerpt,
            content: safeContent,
            status: st,
            cover_media_id: cover?.id || null,
            clear_cover: !cover,
            category_id: categoryId ? Number(categoryId) : editing ? 0 : null,
            tag_ids: tagIds,
            client_name: clientName,
            project_url: projectUrl,
            repo_url: repoUrl,
            started_at: editing ? startedAt || "" : startedAt || null,
            completed_at: editing ? completedAt || "" : completedAt || null,
            is_case_study: isCaseStudy,
            challenge,
            solution,
            result,
            images: gallery
              .filter((g) => g.media_id)
              .map((g, i) => ({ media_id: g.media_id, caption: g.caption || "", sort_order: i })),
            contributors: contribPayload,
          }
        : {
            type: pubType,
            title,
            excerpt,
            content: safeContent,
            status: st,
            cover_media_id: cover?.id || null,
            clear_cover: !cover,
            category_id: categoryId ? Number(categoryId) : editing ? 0 : null,
            tag_ids: tagIds,
            paper_url: paperUrl,
            code_url: codeUrl,
            bibtex,
            contributors: contribPayload,
          };

    try {
      if (editing) {
        await apiFetch(`/api/portal/${kind}/${editing.id}`, { method: "PUT", body: JSON.stringify(body) });
        toast.success(submitForReview ? "Draft updated and submitted for review" : "Draft updated");
      } else {
        await apiFetch(`/api/portal/${kind}`, { method: "POST", body: JSON.stringify(body) });
        toast.success(submitForReview ? "Submitted for admin review" : "Saved as draft");
      }
      clearDraftAutosave(draftKey);
      setOpen(false);
      await load(kind, pubFilter);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      const label = ("name" in item ? item.name : item.title) || "";
      return label.toLowerCase().includes(q) || (item.slug || "").toLowerCase().includes(q);
    });
  }, [items, search, statusFilter]);

  const lastPage = Math.max(1, Math.ceil(filteredItems.length / CONTENT_PER_PAGE));
  const safePage = Math.min(page, lastPage);
  const visibleItems = filteredItems.slice(
    (safePage - 1) * CONTENT_PER_PAGE,
    safePage * CONTENT_PER_PAGE
  );

  const taxonomyScope =
    kind === "models" ? "model" : kind === "work" ? "work" : pubType;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Draft & Submit</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">My Content Drafts</h1>
        </div>
        <Button variant="accent" onClick={openNew}>
          <Plus className="h-4 w-4" /> New {KIND_LABELS[kind]}
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-2">
            {(["publications", "models", "work"] as const).map((k) => (
              <Button
                key={k}
                size="sm"
                variant={kind === k ? "default" : "outline"}
                onClick={() => {
                  setKind(k);
                  setPage(1);
                }}
                className="capitalize"
              >
                {k}
              </Button>
            ))}
          </div>
          {kind === "publications" && (
            <div className="flex gap-1.5">
              {(["all", "research", "newsroom"] as const).map((pf) => (
                <Button
                  key={pf}
                  size="sm"
                  variant={pubFilter === pf ? "accent" : "ghost"}
                  onClick={() => {
                    setPubFilter(pf);
                    setPage(1);
                  }}
                  className="capitalize"
                >
                  {pf}
                </Button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="h-3.5 w-3.5 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search title or slug..."
              className="h-9 pl-8 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-md border border-[#D4D0C5] bg-white px-2.5 text-xs text-[#1D2023]"
          >
            <option value="all">All Status</option>
            <option value="draft">draft</option>
            <option value="pending">pending</option>
            <option value="published">published</option>
            <option value="rejected">rejected</option>
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-[#E5E2D9] bg-white divide-y divide-[#E5E2D9]">
        {items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5A6068]">No {kind} items yet.</div>
        ) : visibleItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5A6068]">No {kind} items match your filter.</div>
        ) : (
          visibleItems.map((item) => {
            const label = "name" in item ? item.name : item.title;
            const isCreator = !item.created_by || item.created_by === user?.id;
            const canEdit = isCreator && item.status !== "published";
            const canDelete = isCreator && (item.status === "draft" || item.status === "rejected");
            return (
              <div key={item.id} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-[#1D2023]">{label}</span>
                      {"type" in item && <Badge variant="soft">{item.type}</Badge>}
                      {!isCreator && <Badge variant="soft">Contributor</Badge>}
                    </div>
                    <div className="font-mono text-xs text-[#5A6068]">{item.slug}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        item.status === "published"
                          ? "success"
                          : item.status === "pending"
                          ? "warning"
                          : item.status === "rejected"
                          ? "danger"
                          : "soft"
                      }
                    >
                      {item.status}
                    </Badge>
                    {canEdit && (
                      <Button size="icon" variant="ghost" title="Edit draft" onClick={() => openEdit(item)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {canDelete && (
                      <Button size="icon" variant="ghost" title="Delete draft" onClick={() => setDelTarget(item)}>
                        <Trash2 className="h-3.5 w-3.5 text-red-600" />
                      </Button>
                    )}
                  </div>
                </div>
                {item.status === "rejected" && item.review_note && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span><strong>Admin feedback:</strong> {item.review_note}</span>
                  </div>
                )}
              </div>
            );
          })
        )}
        {filteredItems.length > CONTENT_PER_PAGE && (
          <div className="px-4 pb-4">
            <Pagination
              currentPage={safePage}
              lastPage={lastPage}
              total={filteredItems.length}
              perPage={CONTENT_PER_PAGE}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${KIND_LABELS[kind]} Draft` : `Create ${KIND_LABELS[kind]} Draft`}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <Label>Title / Name *</Label>
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              {kind === "models" && (
                <div className="space-y-1.5">
                  <Label>Version</Label>
                  <Input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="v1.0" />
                </div>
              )}
              {kind === "publications" && !editing && (
                <div className="space-y-1.5">
                  <Label>Publication Type</Label>
                  <select
                    value={pubType}
                    onChange={(e) => {
                      setPubType(e.target.value as "research" | "newsroom");
                      setCategoryId("");
                    }}
                    className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm"
                  >
                    <option value="research">Research Paper</option>
                    <option value="newsroom">Newsroom Update</option>
                  </select>
                </div>
              )}
              {kind === "work" && (
                <div className="space-y-1.5">
                  <Label>Client Name</Label>
                  <Input value={clientName} onChange={(e) => setClientName(e.target.value)} />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Summary / Excerpt *</Label>
              <Textarea required minLength={5} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} rows={2} />
            </div>

            {kind === "models" && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="space-y-1"><Label>Params</Label><Input value={paramsLabel} onChange={(e) => setParamsLabel(e.target.value)} placeholder="1.5B" /></div>
                  <div className="space-y-1"><Label>Size</Label><Input value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} placeholder="GGUF Q4" /></div>
                  <div className="space-y-1"><Label>Context</Label><Input value={contextLabel} onChange={(e) => setContextLabel(e.target.value)} placeholder="32K" /></div>
                  <div className="space-y-1"><Label>License</Label><Input value={license} onChange={(e) => setLicense(e.target.value)} placeholder="Apache-2.0" /></div>
                  <div className="space-y-1"><Label>Release Date</Label><Input type="date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} /></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Hugging Face URL</Label><Input value={hfUrl} onChange={(e) => setHfUrl(e.target.value)} /></div>
                  <div className="space-y-1"><Label>GitHub URL</Label><Input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} /></div>
                  <div className="space-y-1"><Label>Demo URL</Label><Input value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)} /></div>
                  <div className="space-y-1"><Label>Paper URL</Label><Input value={paperUrl} onChange={(e) => setPaperUrl(e.target.value)} /></div>
                </div>
                <div className="space-y-2 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3">
                  <div className="flex items-center justify-between">
                    <Label>Benchmarks</Label>
                    <Button type="button" size="sm" variant="outline" onClick={() => setBenchmarks([...benchmarks, { metric: "", score: "", baseline: "" }])}>+ Row</Button>
                  </div>
                  {benchmarks.map((b, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2">
                      <Input className="col-span-5" placeholder="Metric" value={b.metric} onChange={(e) => { const c = [...benchmarks]; c[i].metric = e.target.value; setBenchmarks(c); }} />
                      <Input className="col-span-3" type="number" step="0.1" placeholder="Score" value={b.score} onChange={(e) => { const c = [...benchmarks]; c[i].score = e.target.value; setBenchmarks(c); }} />
                      <Input className="col-span-3" type="number" step="0.1" placeholder="Baseline" value={b.baseline} onChange={(e) => { const c = [...benchmarks]; c[i].baseline = e.target.value; setBenchmarks(c); }} />
                      <Button type="button" size="icon" variant="ghost" className="col-span-1" onClick={() => setBenchmarks(benchmarks.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
                    </div>
                  ))}
                </div>
                <div className="space-y-2 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3">
                  <div className="flex items-center justify-between">
                    <Label>Specifications</Label>
                    <Button type="button" size="sm" variant="outline" onClick={() => setSpecs([...specs, { label: "", value: "" }])}>+ Spec</Button>
                  </div>
                  {specs.map((s, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2">
                      <Input className="col-span-5" placeholder="Label" value={s.label} onChange={(e) => { const c = [...specs]; c[i].label = e.target.value; setSpecs(c); }} />
                      <Input className="col-span-6" placeholder="Value" value={s.value} onChange={(e) => { const c = [...specs]; c[i].value = e.target.value; setSpecs(c); }} />
                      <Button type="button" size="icon" variant="ghost" className="col-span-1" onClick={() => setSpecs(specs.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {kind === "work" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1"><Label>Live URL</Label><Input value={projectUrl} onChange={(e) => setProjectUrl(e.target.value)} /></div>
                  <div className="space-y-1"><Label>Repo URL</Label><Input value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} /></div>
                  <div className="space-y-1"><Label>Started</Label><Input type="date" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} /></div>
                  <div className="space-y-1"><Label>Completed</Label><Input type="date" value={completedAt} onChange={(e) => setCompletedAt(e.target.value)} /></div>
                </div>
                <label className="flex items-center justify-between rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] px-3 py-2 text-sm max-w-xs">
                  <span>Full Case Study Format</span>
                  <Switch checked={isCaseStudy} onCheckedChange={setIsCaseStudy} />
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1"><Label>Challenge</Label><Textarea rows={2} value={challenge} onChange={(e) => setChallenge(e.target.value)} /></div>
                  <div className="space-y-1"><Label>Solution</Label><Textarea rows={2} value={solution} onChange={(e) => setSolution(e.target.value)} /></div>
                  <div className="space-y-1"><Label>Result</Label><Textarea rows={2} value={result} onChange={(e) => setResult(e.target.value)} /></div>
                </div>
                <div className="space-y-2 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
                    <div className="space-y-0.5">
                      <Label>Gallery Images ({gallery.length})</Label>
                      <p className="text-[11px] text-[#5A6068]">
                        Upload multiple photos at once or pick several from the Media Library.
                      </p>
                    </div>
                    <GalleryPickerDialog
                      label="Add / Upload Photos"
                      endpoint="/api/portal/media"
                      module="work"
                      existingMediaIds={gallery.map((g) => g.media_id)}
                      onAdd={(items) =>
                        setGallery((prev) => [
                          ...prev,
                          ...items.map((m, i) => ({
                            media_id: m.id,
                            caption: "",
                            sort_order: prev.length + i,
                            media: m,
                          })),
                        ])
                      }
                    />
                  </div>
                  {gallery.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {gallery.map((g, idx) => (
                        <div key={`${g.media_id}-${idx}`} className="flex items-center gap-2 rounded-lg border border-[#E5E2D9] bg-white p-2 min-w-0">
                          {g.media?.path_thumb || g.media?.path_original ? (
                            <img src={g.media.path_thumb || g.media.path_original} alt={g.caption || "Gallery"} className="h-10 w-14 rounded object-cover shrink-0" />
                          ) : (
                            <div className="h-10 w-14 rounded bg-[#EFECE4] shrink-0" />
                          )}
                          <Input
                            placeholder="Caption..."
                            value={g.caption || ""}
                            onChange={(e) => {
                              const c = [...gallery];
                              c[idx] = { ...c[idx], caption: e.target.value };
                              setGallery(c);
                            }}
                            className="h-8 text-xs min-w-0 flex-1"
                          />
                          <div className="flex items-center gap-0.5 shrink-0">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              disabled={idx === 0}
                              title="Move up"
                              onClick={() => {
                                const c = [...gallery];
                                [c[idx - 1], c[idx]] = [c[idx], c[idx - 1]];
                                setGallery(c.map((item, j) => ({ ...item, sort_order: j })));
                              }}
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              disabled={idx === gallery.length - 1}
                              title="Move down"
                              onClick={() => {
                                const c = [...gallery];
                                [c[idx + 1], c[idx]] = [c[idx], c[idx + 1]];
                                setGallery(c.map((item, j) => ({ ...item, sort_order: j })));
                              }}
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              title="Remove"
                              onClick={() => setGallery(gallery.filter((_, j) => j !== idx).map((item, j) => ({ ...item, sort_order: j })))}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-600" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {kind === "publications" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1"><Label>Paper URL</Label><Input value={paperUrl} onChange={(e) => setPaperUrl(e.target.value)} /></div>
                <div className="space-y-1"><Label>Code URL</Label><Input value={codeUrl} onChange={(e) => setCodeUrl(e.target.value)} /></div>
              </div>
            )}

            <InlineTaxonomyPicker
              scope={taxonomyScope}
              mode="portal"
              categoryId={categoryId}
              onCategoryChange={setCategoryId}
              selectedTagIds={tagIds}
              onTagsChange={setTagIds}
            />

            <div className="space-y-1.5">
              <Label>Cover Image</Label>
              <ImagePickerDialog
                endpoint="/api/portal/media"
                module={KIND_MODULES[kind]}
                mediaId={cover?.id || null}
                previewUrl={cover?.path_thumb || cover?.path_original}
                onChange={setCover}
              />
            </div>

            <ContributorsPicker
              value={contributors}
              onChange={setContributors}
              label="Co-Authors / Contributors"
              endpoint="/api/team?per_page=100"
            />

            <RichTextEditor value={content} onChange={setContent} placeholder="Write draft content (Write | Preview supported)..." />

            {(kind === "models" || kind === "publications") && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {kind === "models" && (
                  <div className="space-y-1"><Label>CLI Snippet</Label><Textarea rows={2} value={installSnippet} onChange={(e) => setInstallSnippet(e.target.value)} /></div>
                )}
                <div className="space-y-1"><Label>BibTeX</Label><Textarea rows={2} value={bibtex} onChange={(e) => setBibtex(e.target.value)} /></div>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-[#2A2E33] cursor-pointer">
              <input type="checkbox" checked={submitForReview} onChange={(e) => setSubmitForReview(e.target.checked)} />
              Submit directly for admin approval
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button
                type="button"
                variant="accent"
                onClick={(e) => {
                  const form = e.currentTarget.form;
                  if (form && !form.reportValidity()) return;
                  void submit();
                }}
              >
                {submitForReview ? "Submit for Review" : "Save Draft"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(delTarget)}
        onOpenChange={() => setDelTarget(null)}
        title="Delete Draft"
        description={`Delete this ${KIND_LABELS[kind].toLowerCase()} draft permanently?`}
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!delTarget) return;
          try {
            await apiFetch(`/api/portal/${kind}/${delTarget.id}`, { method: "DELETE" });
            toast.success("Draft deleted");
            setDelTarget(null);
            await load(kind, pubFilter);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Delete failed");
          }
        }}
      />
    </div>
  );
}
