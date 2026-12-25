"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Eye, Search } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type { AIModel, ContentRevision, Publication, WorkProject } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/shared/Pagination";
import { formatDateTime } from "@/lib/utils/format";

const PER_PAGE = 10;

type ViewTab = "all" | "drafts" | "revisions";

interface PendingDraftItem {
  kind: "model" | "work" | "publication";
  id: number;
  title: string;
  summary: string;
  status: string;
  created_at?: string;
  endpoint: string;
  subType?: string;
}

function parseJSONObj(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "object") return raw as Record<string, unknown>;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return { raw };
    }
  }
  return {};
}

function ApprovalsInner() {
  const params = useSearchParams();
  const initialStatus = params.get("status") || "pending";
  const [status, setStatus] = useState(initialStatus);
  const [entityFilter, setEntityFilter] = useState("all");
  const [tab, setTab] = useState<ViewTab>("all");
  const [search, setSearch] = useState("");
  const [draftPage, setDraftPage] = useState(1);
  const [revPage, setRevPage] = useState(1);

  const [drafts, setDrafts] = useState<PendingDraftItem[]>([]);
  const [revisions, setRevisions] = useState<ContentRevision[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [diffs, setDiffs] = useState<Record<number, Record<string, unknown>>>({});

  const load = useCallback(async (st: string, ef: string) => {
    const revParams = new URLSearchParams({ status: st, per_page: "50" });
    if (ef !== "all") revParams.set("entity_type", ef);

    const [revRes, modRes, workRes, pubRes] = await Promise.all([
      apiFetch(`/api/admin/revisions?${revParams.toString()}`).catch(() => null),
      st === "pending" || st === "all"
        ? apiFetch(`/api/admin/models?status=pending&per_page=50`).catch(() => null)
        : Promise.resolve(null),
      st === "pending" || st === "all"
        ? apiFetch(`/api/admin/work?status=pending&per_page=50`).catch(() => null)
        : Promise.resolve(null),
      st === "pending" || st === "all"
        ? apiFetch(`/api/admin/publications?status=pending&per_page=50`).catch(() => null)
        : Promise.resolve(null),
    ]);

    setRevisions(revRes ? unwrapList<ContentRevision>(revRes.data) : []);

    const combined: PendingDraftItem[] = [];
    if (modRes && (ef === "all" || ef === "model")) {
      unwrapList<AIModel>(modRes.data).forEach((m) =>
        combined.push({
          kind: "model",
          id: m.id,
          title: m.name,
          summary: m.summary || "",
          status: m.status,
          created_at: m.created_at,
          endpoint: `/api/admin/models/${m.id}`,
        })
      );
    }
    if (workRes && (ef === "all" || ef === "work")) {
      unwrapList<WorkProject>(workRes.data).forEach((w) =>
        combined.push({
          kind: "work",
          id: w.id,
          title: w.title,
          summary: w.excerpt || "",
          status: w.status,
          created_at: w.created_at,
          endpoint: `/api/admin/work/${w.id}`,
        })
      );
    }
    if (pubRes && (ef === "all" || ef === "publication")) {
      unwrapList<Publication>(pubRes.data).forEach((p) =>
        combined.push({
          kind: "publication",
          id: p.id,
          title: p.title,
          summary: p.excerpt || "",
          status: p.status,
          created_at: p.created_at,
          endpoint: `/api/admin/publications/${p.id}`,
          subType: p.type,
        })
      );
    }
    setDrafts(combined);
  }, []);

  useEffect(() => {
    void load(status, entityFilter);
  }, [status, entityFilter, load]);

  const reviewRevision = async (id: number, decision: "approved" | "rejected") => {
    const key = `rev-${id}`;
    try {
      await apiFetch(`/api/admin/revisions/${id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision, review_note: notes[key] || "" }),
      });
      toast.success(`Revision ${decision}`);
      await load(status, entityFilter);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Review failed");
    }
  };

  const reviewDraft = async (item: PendingDraftItem, decision: "published" | "rejected") => {
    const key = `draft-${item.kind}-${item.id}`;
    try {
      await apiFetch(item.endpoint, {
        method: "PUT",
        body: JSON.stringify({
          status: decision,
          review_note: notes[key] || "",
        }),
      });
      toast.success(`${item.title} ${decision === "published" ? "published" : "rejected"}`);
      await load(status, entityFilter);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  };

  const loadRevisionDiff = async (id: number) => {
    if (diffs[id] !== undefined) {
      setDiffs((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      return;
    }
    try {
      const res = await apiFetch<{ revision: ContentRevision; live_content: Record<string, unknown> | null }>(
        `/api/admin/revisions/${id}`
      );
      setDiffs((prev) => ({ ...prev, [id]: res.data?.live_content || {} }));
    } catch {
      toast.error("Could not load live comparison");
    }
  };

  const filteredDrafts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return drafts;
    return drafts.filter(
      (d) =>
        (d.title || "").toLowerCase().includes(q) ||
        (d.summary || "").toLowerCase().includes(q) ||
        (d.kind || "").toLowerCase().includes(q) ||
        (d.subType || "").toLowerCase().includes(q)
    );
  }, [drafts, search]);

  const filteredRevisions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return revisions;
    return revisions.filter(
      (r) =>
        (r.summary_note || "").toLowerCase().includes(q) ||
        (r.entity_type || "").toLowerCase().includes(q) ||
        (r.submitter?.name || "").toLowerCase().includes(q) ||
        (r.review_note || "").toLowerCase().includes(q)
    );
  }, [revisions, search]);

  const draftLastPage = Math.max(1, Math.ceil(filteredDrafts.length / PER_PAGE));
  const safeDraftPage = Math.min(draftPage, draftLastPage);
  const visibleDrafts = filteredDrafts.slice((safeDraftPage - 1) * PER_PAGE, safeDraftPage * PER_PAGE);

  const revLastPage = Math.max(1, Math.ceil(filteredRevisions.length / PER_PAGE));
  const safeRevPage = Math.min(revPage, revLastPage);
  const visibleRevisions = filteredRevisions.slice((safeRevPage - 1) * PER_PAGE, safeRevPage * PER_PAGE);

  const showDrafts = tab === "all" || tab === "drafts";
  const showRevisions = tab === "all" || tab === "revisions";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Editorial Workflow</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Approvals & Revisions</h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["pending", "approved", "rejected", "all"].map((st) => (
            <Button
              key={st}
              size="sm"
              variant={status === st ? "default" : "outline"}
              onClick={() => {
                setStatus(st);
                setDraftPage(1);
                setRevPage(1);
              }}
            >
              {st}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant={tab === "all" ? "accent" : "outline"}
            onClick={() => {
              setTab("all");
              setDraftPage(1);
              setRevPage(1);
            }}
          >
            All ({filteredDrafts.length + filteredRevisions.length})
          </Button>
          <Button
            size="sm"
            variant={tab === "drafts" ? "accent" : "outline"}
            onClick={() => {
              setTab("drafts");
              setDraftPage(1);
            }}
          >
            Pending New Drafts ({filteredDrafts.length})
          </Button>
          <Button
            size="sm"
            variant={tab === "revisions" ? "accent" : "outline"}
            onClick={() => {
              setTab("revisions");
              setRevPage(1);
            }}
          >
            Content Revisions ({filteredRevisions.length})
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-3.5 w-3.5 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setDraftPage(1);
                setRevPage(1);
              }}
              placeholder="Search title, summary, or member..."
              className="h-9 pl-8 text-xs"
            />
          </div>
          <select
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value);
              setDraftPage(1);
              setRevPage(1);
            }}
            className="h-9 rounded-md border border-[#D4D0C5] bg-white px-3 text-xs"
          >
            <option value="all">All Types</option>
            <option value="model">AI Models</option>
            <option value="work">Applied Work</option>
            <option value="publication">Publications</option>
          </select>
        </div>
      </div>

      {showDrafts && filteredDrafts.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-mono text-xs uppercase tracking-widest text-[#5A6068]">
            Pending Member Submissions ({filteredDrafts.length})
          </h2>
          {visibleDrafts.map((item) => {
            const key = `draft-${item.kind}-${item.id}`;
            return (
              <div key={key} className="rounded-xl border border-[#E5E2D9] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="soft">{item.subType || item.kind}</Badge>
                      <span className="font-mono text-xs text-[#5A6068]">#{item.id}</span>
                      <Badge variant="warning">pending</Badge>
                    </div>
                    <h3 className="font-serif text-xl text-[#1D2023]">{item.title}</h3>
                    {item.summary && <p className="text-sm text-[#5A6068]">{item.summary}</p>}
                    {item.created_at && (
                      <p className="text-xs text-[#8A8F98]">Submitted {formatDateTime(item.created_at)}</p>
                    )}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={notes[key] || ""}
                    onChange={(e) => setNotes({ ...notes, [key]: e.target.value })}
                    placeholder="Optional review note (shown to member if rejected)..."
                    className="flex-1"
                  />
                  <Button variant="accent" size="sm" onClick={() => reviewDraft(item, "published")}>
                    Approve & Publish
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => reviewDraft(item, "rejected")}>
                    Reject
                  </Button>
                </div>
              </div>
            );
          })}
          {filteredDrafts.length > PER_PAGE && (
            <Pagination
              currentPage={safeDraftPage}
              lastPage={draftLastPage}
              total={filteredDrafts.length}
              perPage={PER_PAGE}
              onPageChange={setDraftPage}
            />
          )}
        </div>
      )}

      {showRevisions && (
        <div className="space-y-3">
          {filteredRevisions.length > 0 && (
            <h2 className="font-mono text-xs uppercase tracking-widest text-[#5A6068]">
              Proposed Revisions ({filteredRevisions.length})
            </h2>
          )}
          {filteredRevisions.length === 0 && (!showDrafts || filteredDrafts.length === 0) ? (
            <div className="rounded-xl border border-[#E5E2D9] bg-white p-10 text-center text-sm text-[#5A6068]">
              No {status} items found.
            </div>
          ) : (
            visibleRevisions.map((r) => {
              const key = `rev-${r.id}`;
              const proposedObj = parseJSONObj(r.payload_json);
              const liveObj = diffs[r.id];
              return (
                <div key={r.id} className="rounded-xl border border-[#E5E2D9] bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="soft">{r.entity_type}</Badge>
                        <span className="font-mono text-xs text-[#5A6068]">#{r.entity_id}</span>
                        <Badge
                          variant={
                            r.status === "approved"
                              ? "success"
                              : r.status === "rejected"
                              ? "danger"
                              : "warning"
                          }
                        >
                          {r.status}
                        </Badge>
                      </div>
                      <p className="text-sm font-medium text-[#1D2023] mt-1">
                        {r.summary_note || "Proposed revision"}
                      </p>
                      <p className="text-xs text-[#5A6068]">
                        By {r.submitter?.name || "Member"} | {formatDateTime(r.created_at)}
                      </p>
                    </div>
                    <Button type="button" size="sm" variant="outline" onClick={() => loadRevisionDiff(r.id)}>
                      <Eye className="h-3.5 w-3.5" />
                      {liveObj ? "Hide Live Comparison" : "Compare with Live"}
                    </Button>
                  </div>

                  {liveObj ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className="font-mono text-[10px] uppercase text-[#5A6068]">Current Live Fields</div>
                        <pre className="max-h-56 overflow-auto rounded-lg bg-[#F7F6F2] border border-[#E5E2D9] p-3 font-mono text-xs text-[#1D2023]">
                          {JSON.stringify(
                            Object.fromEntries(
                              Object.keys(proposedObj).map((k) => [k, liveObj[k] ?? ""])
                            ),
                            null,
                            2
                          )}
                        </pre>
                      </div>
                      <div className="space-y-1">
                        <div className="font-mono text-[10px] uppercase text-emerald-700">Proposed Changes</div>
                        <pre className="max-h-56 overflow-auto rounded-lg bg-[#1D2023] p-3 font-mono text-xs text-[#F7F6F2]">
                          {JSON.stringify(proposedObj, null, 2)}
                        </pre>
                      </div>
                    </div>
                  ) : (
                    <pre className="max-h-48 overflow-auto rounded-lg bg-[#1D2023] p-3 font-mono text-xs text-[#F7F6F2]">
                      {JSON.stringify(proposedObj, null, 2)}
                    </pre>
                  )}

                  {r.review_note && r.status !== "pending" && (
                    <div className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] px-3 py-2 text-xs text-[#42474F]">
                      <strong>Review note:</strong> {r.review_note}
                    </div>
                  )}

                  {r.status === "pending" && (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Input
                        value={notes[key] || ""}
                        onChange={(e) => setNotes({ ...notes, [key]: e.target.value })}
                        placeholder="Optional review note..."
                        className="flex-1"
                      />
                      <Button variant="accent" size="sm" onClick={() => reviewRevision(r.id, "approved")}>
                        Approve & Apply
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => reviewRevision(r.id, "rejected")}>
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              );
            })
          )}
          {filteredRevisions.length > PER_PAGE && (
            <Pagination
              currentPage={safeRevPage}
              lastPage={revLastPage}
              total={filteredRevisions.length}
              perPage={PER_PAGE}
              onPageChange={setRevPage}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminApprovalsPage() {
  return (
    <Suspense fallback={<div className="py-8 text-center text-sm text-[#5A6068]">Loading...</div>}>
      <ApprovalsInner />
    </Suspense>
  );
}
