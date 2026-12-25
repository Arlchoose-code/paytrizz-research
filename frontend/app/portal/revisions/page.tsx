"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type { AIModel, ContentRevision, Publication, WorkProject } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/card";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import { Pagination } from "@/components/shared/Pagination";

const HISTORY_PER_PAGE = 10;

interface EditableEntity {
  id: number;
  label: string;
  summary: string;
  content: string;
  challenge?: string;
  solution?: string;
  result?: string;
}

export default function PortalRevisionsPage() {
  const [entityType, setEntityType] = useState<"model" | "work" | "publication">("work");
  const [entities, setEntities] = useState<EditableEntity[]>([]);
  const [entityId, setEntityId] = useState<string>("");
  const [summaryNote, setSummaryNote] = useState("");
  const [itemTitle, setItemTitle] = useState("");
  const [itemSummary, setItemSummary] = useState("");
  const [content, setContent] = useState("");
  const [challenge, setChallenge] = useState("");
  const [solution, setSolution] = useState("");
  const [result, setResult] = useState("");
  const [history, setHistory] = useState<ContentRevision[]>([]);
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState("all");
  const [historyPage, setHistoryPage] = useState(1);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return history.filter((h) => {
      if (historyStatus !== "all" && h.status !== historyStatus) return false;
      if (!q) return true;
      return (
        (h.summary_note || "").toLowerCase().includes(q) ||
        (h.entity_type || "").toLowerCase().includes(q) ||
        (h.review_note || "").toLowerCase().includes(q)
      );
    });
  }, [history, historySearch, historyStatus]);

  const historyLastPage = Math.max(1, Math.ceil(filteredHistory.length / HISTORY_PER_PAGE));
  const safeHistoryPage = Math.min(historyPage, historyLastPage);
  const visibleHistory = filteredHistory.slice(
    (safeHistoryPage - 1) * HISTORY_PER_PAGE,
    safeHistoryPage * HISTORY_PER_PAGE
  );

  const loadHistory = async () => {
    const res = await apiFetch("/api/portal/revisions?per_page=50");
    setHistory(unwrapList<ContentRevision>(res.data));
  };

  useEffect(() => {
    void loadHistory().catch(() => {});
  }, []);

  useEffect(() => {
    const ep =
      entityType === "model"
        ? "/api/portal/models"
        : entityType === "work"
        ? "/api/portal/work"
        : "/api/portal/publications";
    apiFetch(ep)
      .then((res) => {
        const list = unwrapList<AIModel | WorkProject | Publication>(res.data)
          .filter((item) => item.status === "published")
          .map((item) => {
            const w = item as WorkProject;
            return {
              id: item.id,
              label: "name" in item ? item.name : item.title,
              summary: ("summary" in item ? item.summary : "excerpt" in item ? item.excerpt : "") || "",
              content: item.content || "",
              challenge: w.challenge || "",
              solution: w.solution || "",
              result: w.result || "",
            };
          });
        setEntities(list);
        if (list.length > 0) {
          const first = list[0];
          setEntityId(String(first.id));
          setItemTitle(first.label);
          setItemSummary(first.summary);
          setContent(first.content);
          setChallenge(first.challenge || "");
          setSolution(first.solution || "");
          setResult(first.result || "");
        } else {
          setEntityId("");
          setItemTitle("");
          setItemSummary("");
          setContent("");
          setChallenge("");
          setSolution("");
          setResult("");
        }
      })
      .catch(() => setEntities([]));
  }, [entityType]);

  const handleSelectEntity = (idStr: string) => {
    setEntityId(idStr);
    const found = entities.find((e) => String(e.id) === idStr);
    if (found) {
      setItemTitle(found.label);
      setItemSummary(found.summary);
      setContent(found.content);
      setChallenge(found.challenge || "");
      setSolution(found.solution || "");
      setResult(found.result || "");
    }
  };

  const submitRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entityId) return;

    const payloadJson =
      entityType === "model"
        ? { name: itemTitle, summary: itemSummary, content }
        : entityType === "work"
        ? { title: itemTitle, excerpt: itemSummary, content, challenge, solution, result }
        : { title: itemTitle, excerpt: itemSummary, content };

    try {
      await apiFetch("/api/portal/revisions", {
        method: "POST",
        body: JSON.stringify({
          entity_type: entityType,
          entity_id: Number(entityId),
          summary_note: summaryNote.trim(),
          payload_json: payloadJson,
        }),
      });
      toast.success("Revision submitted for admin review");
      setSummaryNote("");
      await loadHistory();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit revision");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow-label mb-1 block">Collaborative Editing</span>
        <h1 className="font-serif text-3xl text-[#1D2023]">Propose Revision</h1>
        <p className="text-sm text-[#5A6068] mt-1">
          Submit updates to published items you own or contribute to. An admin reviews and applies them live.
        </p>
      </div>

      <form onSubmit={submitRevision} className="rounded-xl border border-[#E5E2D9] bg-white p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Content Type</Label>
            <select
              value={entityType}
              onChange={(e) => setEntityType(e.target.value as "model" | "work" | "publication")}
              className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm"
            >
              <option value="work">Applied Work Project</option>
              <option value="model">AI Model</option>
              <option value="publication">Publication</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Select Published Item</Label>
            <select
              value={entityId}
              onChange={(e) => handleSelectEntity(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm"
            >
              {entities.length === 0 ? (
                <option value="">No published items assigned</option>
              ) : (
                entities.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.label}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Change Summary *</Label>
          <Input
            required
            value={summaryNote}
            onChange={(e) => setSummaryNote(e.target.value)}
            placeholder="Describe what you improved or updated"
          />
        </div>

        {entityId && (
          <>
            <div className="space-y-1.5">
              <Label>{entityType === "model" ? "Proposed Model Name" : "Proposed Title"}</Label>
              <Input value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{entityType === "model" ? "Proposed Summary" : "Proposed Excerpt"}</Label>
              <Textarea rows={2} value={itemSummary} onChange={(e) => setItemSummary(e.target.value)} />
            </div>
            {entityType === "work" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1"><Label>Challenge</Label><Textarea rows={2} value={challenge} onChange={(e) => setChallenge(e.target.value)} /></div>
                <div className="space-y-1"><Label>Solution</Label><Textarea rows={2} value={solution} onChange={(e) => setSolution(e.target.value)} /></div>
                <div className="space-y-1"><Label>Result</Label><Textarea rows={2} value={result} onChange={(e) => setResult(e.target.value)} /></div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Proposed Content (TipTap Write | Preview)</Label>
              <RichTextEditor value={content} onChange={setContent} />
            </div>
          </>
        )}

        <div className="flex justify-end">
          <Button type="submit" variant="accent" disabled={!entityId}>
            Submit Revision
          </Button>
        </div>
      </form>

      <div className="rounded-xl border border-[#E5E2D9] bg-white divide-y divide-[#E5E2D9]">
        <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
            My Submitted Revisions ({history.length})
          </div>
          {history.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-52">
                <Search className="h-3.5 w-3.5 text-[#8E939A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={historySearch}
                  onChange={(e) => {
                    setHistorySearch(e.target.value);
                    setHistoryPage(1);
                  }}
                  placeholder="Search revisions..."
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <select
                value={historyStatus}
                onChange={(e) => {
                  setHistoryStatus(e.target.value);
                  setHistoryPage(1);
                }}
                className="h-8 rounded-md border border-[#D4D0C5] bg-white px-2 text-xs text-[#1D2023]"
              >
                <option value="all">All Status</option>
                <option value="pending">pending</option>
                <option value="approved">approved</option>
                <option value="rejected">rejected</option>
              </select>
            </div>
          )}
        </div>
        {history.length === 0 ? (
          <div className="p-6 text-center text-sm text-[#5A6068]">No revisions submitted yet.</div>
        ) : visibleHistory.length === 0 ? (
          <div className="p-6 text-center text-sm text-[#5A6068]">No revisions match your filter.</div>
        ) : (
          visibleHistory.map((h) => (
            <div key={h.id} className="p-4 flex items-center justify-between gap-3 text-sm">
              <div>
                <div className="font-medium text-[#1D2023]">
                  {h.summary_note || `${h.entity_type} #${h.entity_id}`}
                </div>
                {h.review_note && <div className="text-xs text-[#5A6068]">Admin note: {h.review_note}</div>}
              </div>
              <Badge variant={h.status === "approved" ? "success" : h.status === "rejected" ? "danger" : "warning"}>
                {h.status}
              </Badge>
            </div>
          ))
        )}
        {filteredHistory.length > HISTORY_PER_PAGE && (
          <div className="px-4 pb-4">
            <Pagination
              currentPage={safeHistoryPage}
              lastPage={historyLastPage}
              total={filteredHistory.length}
              perPage={HISTORY_PER_PAGE}
              onPageChange={setHistoryPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}
