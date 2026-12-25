"use client";

import { useEffect, useState } from "react";
import { Download, Search, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type { NewsletterBroadcast, NewsletterSubscriber, PaginatedData } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/card";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import { Pagination } from "@/components/shared/Pagination";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { formatDateTime } from "@/lib/utils/format";

export default function AdminNewsletterPage() {
  const [tab, setTab] = useState<"subscribers" | "broadcasts">("subscribers");
  const [data, setData] = useState<PaginatedData<NewsletterSubscriber> | null>(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [delTarget, setDelTarget] = useState<NewsletterSubscriber | null>(null);

  const [broadcasts, setBroadcasts] = useState<NewsletterBroadcast[]>([]);
  const [bSubject, setBSubject] = useState("");
  const [bBodyHtml, setBBodyHtml] = useState("");
  const [confirmSend, setConfirmSend] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  const loadBroadcasts = async () => {
    const res = await apiFetch("/api/admin/newsletter/broadcasts");
    setBroadcasts(unwrapList<NewsletterBroadcast>(res.data));
  };

  const load = async (p = page, st = statusFilter, q = search) => {
    const params = new URLSearchParams({ page: String(p), per_page: "20" });
    if (st !== "all") params.set("status", st);
    if (q.trim()) params.set("search", q.trim());
    const res = await apiFetch<PaginatedData<NewsletterSubscriber>>(`/api/admin/newsletter?${params.toString()}`);
    setData(res.data || null);
  };

  useEffect(() => {
    void load(page, statusFilter, search).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter]);

  useEffect(() => {
    if (tab === "broadcasts") void loadBroadcasts().catch(() => {});
  }, [tab]);

  const sendBroadcast = async (sendNow: boolean) => {
    if (!bSubject.trim() || !bBodyHtml.trim()) {
      toast.error("Subject and content are required");
      return;
    }
    setSendingBroadcast(true);
    try {
      await apiFetch("/api/admin/newsletter/broadcasts", {
        method: "POST",
        body: JSON.stringify({
          subject: bSubject.trim(),
          body_html: bBodyHtml,
          send_now: sendNow,
        }),
      });
      toast.success(sendNow ? "Broadcast queued for active subscribers!" : "Broadcast draft saved");
      setBSubject("");
      setBBodyHtml("");
      await loadBroadcasts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Broadcast failed");
    } finally {
      setSendingBroadcast(false);
    }
  };

  const items = data?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Audience</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Newsletter</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant={tab === "subscribers" ? "default" : "outline"} onClick={() => setTab("subscribers")}>
            Subscribers
          </Button>
          <Button size="sm" variant={tab === "broadcasts" ? "default" : "outline"} onClick={() => setTab("broadcasts")}>
            Broadcasts / Digest
          </Button>
          {tab === "subscribers" && (
            <Button
              type="button"
              size="sm"
              onClick={async () => {
                try {
                  const qs = statusFilter !== "all" ? `?status=${encodeURIComponent(statusFilter)}` : "";
                  const res = await fetch(`/api/admin/newsletter/export${qs}`, { credentials: "include" });
                  if (!res.ok) throw new Error("Export failed");
                  const blob = await res.blob();
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "newsletter-subscribers.csv";
                  a.click();
                  URL.revokeObjectURL(url);
                } catch {
                  toast.error("Failed to export CSV");
                }
              }}
            >
              <Download className="h-3.5 w-3.5 text-[#FCCF00]" /> Export CSV
            </Button>
          )}
        </div>
      </div>

      {tab === "broadcasts" ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#E5E2D9] bg-white p-6 space-y-4">
            <h2 className="font-serif text-2xl text-[#1D2023]">Compose Digest / Release Update</h2>
            <p className="text-xs text-[#5A6068]">
              Queued through the AWS SES email outbox with an automatic personal unsubscribe link for each active subscriber.
            </p>
            <div className="space-y-1.5">
              <Label>Subject *</Label>
              <Input value={bSubject} onChange={(e) => setBSubject(e.target.value)} placeholder="Release Dispatch: Noe-1 v1.1 & Quantization Notes" />
            </div>
            <div className="space-y-1.5">
              <Label>Email Content *</Label>
              <RichTextEditor value={bBodyHtml} onChange={setBBodyHtml} placeholder="Write your lab update..." minHeight={200} />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" disabled={sendingBroadcast} onClick={() => sendBroadcast(false)}>
                Save Draft
              </Button>
              <Button
                type="button"
                variant="accent"
                disabled={sendingBroadcast || !bSubject.trim() || !bBodyHtml.trim()}
                onClick={() => setConfirmSend(true)}
              >
                <Send className="h-4 w-4" /> Queue Broadcast
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E2D9] bg-white overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
                <tr>
                  <th className="px-4 py-3 text-left">Subject</th>
                  <th className="px-4 py-3 text-left">Recipients</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2D9]">
                {broadcasts.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-sm text-[#5A6068]">No broadcasts yet.</td></tr>
                ) : (
                  broadcasts.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-3 font-medium text-[#1D2023]">{b.subject}</td>
                      <td className="px-4 py-3 font-mono text-xs">{b.recipient_count}</td>
                      <td className="px-4 py-3"><Badge variant={b.status === "sent" || b.status === "queued" ? "success" : "soft"}>{b.status}</Badge></td>
                      <td className="px-4 py-3 font-mono text-xs text-[#5A6068]">{formatDateTime(b.sent_at || b.created_at)}</td>
                      <td className="px-4 py-3 text-right">
                        {b.status === "draft" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="accent"
                              onClick={async () => {
                                try {
                                  await apiFetch(`/api/admin/newsletter/broadcasts/${b.id}/send`, { method: "POST" });
                                  toast.success("Broadcast queued for delivery");
                                  await loadBroadcasts();
                                } catch (err) {
                                  toast.error(err instanceof Error ? err.message : "Failed to queue broadcast");
                                }
                              }}
                            >
                              <Send className="h-3 w-3" /> Send
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label="Delete draft broadcast"
                              onClick={async () => {
                                try {
                                  await apiFetch(`/api/admin/newsletter/broadcasts/${b.id}`, { method: "DELETE" });
                                  toast.success("Draft deleted");
                                  await loadBroadcasts();
                                } catch (err) {
                                  toast.error(err instanceof Error ? err.message : "Failed to delete draft");
                                }
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-600" />
                            </Button>
                          </div>
                        ) : (
                          <span className="font-mono text-[10px] text-[#8E939A]">Queued</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex flex-wrap gap-1.5">
          {["all", "active", "unsubscribed", "bounced", "complained"].map((st) => (
            <Button key={st} size="sm" variant={statusFilter === st ? "default" : "outline"} onClick={() => { setPage(1); setStatusFilter(st); }} className="capitalize">
              {st}
            </Button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); void load(1, statusFilter, search); }} className="flex gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search email..." className="pl-9" />
          </div>
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </div>

      <div className="rounded-xl border border-[#E5E2D9] bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
            <tr>
              <th className="px-4 py-3 text-left">Email</th>
              <th className="px-4 py-3 text-left">Source</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Subscribed</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E2D9]">
            {items.map((sub) => (
              <tr key={sub.id}>
                <td className="px-4 py-3 font-mono text-xs">{sub.email}</td>
                <td className="px-4 py-3 text-xs text-[#5A6068]">{sub.source || "footer"}</td>
                <td className="px-4 py-3"><Badge variant={sub.status === "active" ? "success" : "warning"}>{sub.status}</Badge></td>
                <td className="px-4 py-3 text-xs text-[#5A6068]">{formatDateTime(sub.created_at)}</td>
                <td className="px-4 py-3 text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDelTarget(sub)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && (
        <Pagination currentPage={data.current_page} lastPage={data.last_page} total={data.total} perPage={data.per_page} onPageChange={setPage} />
      )}
        </>
      )}

      <ConfirmDialog
        open={confirmSend}
        onOpenChange={setConfirmSend}
        title="Send Newsletter Broadcast"
        description={`Queue "${bSubject}" to all active newsletter subscribers now?`}
        confirmLabel="Queue Broadcast"
        onConfirm={async () => {
          setConfirmSend(false);
          await sendBroadcast(true);
        }}
      />

      <ConfirmDialog
        open={Boolean(delTarget)}
        onOpenChange={() => setDelTarget(null)}
        title="Remove Subscriber"
        description={`Remove ${delTarget?.email} from the newsletter list?`}
        destructive
        confirmLabel="Remove"
        onConfirm={async () => {
          if (!delTarget) return;
          try {
            await apiFetch(`/api/admin/newsletter/${delTarget.id}`, { method: "DELETE" });
            toast.success("Subscriber removed");
            setDelTarget(null);
            await load(page, statusFilter, search);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Failed to remove subscriber");
          }
        }}
      />
    </div>
  );
}
