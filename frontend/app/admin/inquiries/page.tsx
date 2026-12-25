"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { Inquiry, PaginatedData } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { CannedRepliesMenu } from "@/components/shared/CannedRepliesMenu";
import { Pagination } from "@/components/shared/Pagination";
import { formatDateTime } from "@/lib/utils/format";

function InquiriesInner() {
  const searchParams = useSearchParams();
  const deepLinkId = searchParams.get("id");

  const [data, setData] = useState<PaginatedData<Inquiry> | null>(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [topicFilter, setTopicFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Inquiry | null>(null);
  const [editStatus, setEditStatus] = useState("new");
  const [fromAddress, setFromAddress] = useState("hello@paytrizz.com");
  const [replySubject, setReplySubject] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [delTarget, setDelTarget] = useState<Inquiry | null>(null);
  const [sending, setSending] = useState(false);

  const load = async (p = page, st = statusFilter, tp = topicFilter, q = search) => {
    const params = new URLSearchParams({ page: String(p), per_page: "15" });
    if (st !== "all") params.set("status", st);
    if (tp !== "all") params.set("topic", tp);
    if (q.trim()) params.set("search", q.trim());
    const res = await apiFetch<PaginatedData<Inquiry>>(`/api/admin/inquiries?${params.toString()}`);
    setData(res.data || null);
  };

  useEffect(() => {
    void load(page, statusFilter, topicFilter, search).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter, topicFilter]);

  useEffect(() => {
    if (!deepLinkId) return;
    apiFetch<Inquiry>(`/api/admin/inquiries/${encodeURIComponent(deepLinkId)}`)
      .then((res) => {
        if (res.data) {
          setSelected(res.data);
          setEditStatus(res.data.status);
          setReplySubject(`Re: [${res.data.ticket_code}] ${res.data.subject}`);
        }
      })
      .catch(() => {});
  }, [deepLinkId]);

  const items = data?.data || [];

  const openDetail = async (inq: Inquiry) => {
    try {
      const res = await apiFetch<Inquiry>(`/api/admin/inquiries/${inq.id}`);
      const full = res.data || inq;
      setSelected(full);
      setEditStatus(full.status);
      setReplySubject(`Re: [${full.ticket_code}] ${full.subject}`);
      setReplyBody("");
    } catch {
      setSelected(inq);
    }
  };

  const updateStatus = async (next: string) => {
    if (!selected) return;
    setEditStatus(next);
    try {
      await apiFetch(`/api/admin/inquiries/${selected.id}`, {
        method: "PUT",
        body: JSON.stringify({ status: next }),
      });
      toast.success(`Marked as ${next}`);
      await load(page, statusFilter, topicFilter, search);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  };

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSending(true);
    try {
      await apiFetch(`/api/admin/inquiries/${selected.id}/reply`, {
        method: "POST",
        body: JSON.stringify({
          from_address: fromAddress.trim() || undefined,
          subject: replySubject.trim() || undefined,
          body_text: replyBody,
        }),
      });
      toast.success(`Reply sent via ${fromAddress}`);
      setReplyBody("");
      await load(page, statusFilter, topicFilter, search);
      await openDetail(selected);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reply failed");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Decoupled CRM Desk</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Inquiries</h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["all", "new", "in_progress", "replied", "closed", "spam"].map((st) => (
            <Button key={st} size="sm" variant={statusFilter === st ? "default" : "outline"} onClick={() => { setPage(1); setStatusFilter(st); }} className="capitalize">
              {st.replace("_", " ")}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <select
          value={topicFilter}
          onChange={(e) => { setPage(1); setTopicFilter(e.target.value); }}
          className="h-9 rounded-md border border-[#D4D0C5] bg-white px-3 text-xs capitalize"
        >
          <option value="all">All Topics</option>
          <option value="research">Research</option>
          <option value="engineering">Engineering</option>
          <option value="model">Model Licensing</option>
          <option value="general">General</option>
        </select>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); void load(1, statusFilter, topicFilter, search); }} className="flex gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ticket, name, email, subject..." className="pl-9" />
          </div>
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </div>

      <div className="rounded-xl border border-[#E5E2D9] bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
            <tr>
              <th className="px-4 py-3 text-left">Ticket</th>
              <th className="px-4 py-3 text-left">From</th>
              <th className="px-4 py-3 text-left">Topic / Subject</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E2D9]">
            {items.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-[#5A6068]">No inquiries found.</td></tr>
            ) : (
              items.map((inq) => (
                <tr key={inq.id} className="hover:bg-[#FAFAF7]">
                  <td className="px-4 py-3 font-mono text-xs cursor-pointer" onClick={() => openDetail(inq)}>{inq.ticket_code}</td>
                  <td className="px-4 py-3 cursor-pointer" onClick={() => openDetail(inq)}>
                    <div className="font-medium text-[#1D2023]">{inq.name}</div>
                    <div className="text-xs text-[#5A6068]">{inq.email}</div>
                  </td>
                  <td className="px-4 py-3 text-[#2A2E33] cursor-pointer" onClick={() => openDetail(inq)}>
                    <div className="flex items-center gap-2">
                      {inq.topic && <Badge variant="soft">{inq.topic}</Badge>}
                      <span>{inq.subject}</span>
                    </div>
                    <div className="font-mono text-[10px] text-[#8E939A]">{formatDateTime(inq.created_at)}</div>
                  </td>
                  <td className="px-4 py-3"><Badge variant={inq.status === "new" ? "accent" : inq.status === "replied" ? "success" : "soft"}>{inq.status}</Badge></td>
                  <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                    <Button size="sm" variant="outline" onClick={() => openDetail(inq)}>Open</Button>
                    <Button size="icon" variant="ghost" onClick={() => setDelTarget(inq)}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {data && (
        <Pagination currentPage={data.current_page} lastPage={data.last_page} total={data.total} perPage={data.per_page} onPageChange={setPage} />
      )}

      <Dialog open={Boolean(selected)} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.subject}</DialogTitle>
                <DialogDescription>
                  {selected.ticket_code} | From {selected.name} ({selected.email})
                  {selected.company ? ` | ${selected.company}` : ""}
                  {selected.phone ? ` | ${selected.phone}` : ""}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="soft">{selected.topic || "general"}</Badge>
                  </div>
                  <select value={editStatus} onChange={(e) => void updateStatus(e.target.value)} className="h-9 rounded-lg border border-[#D4D0C5] bg-white px-3 text-xs capitalize">
                    <option value="new">New</option>
                    <option value="in_progress">In Progress</option>
                    <option value="replied">Replied</option>
                    <option value="closed">Closed</option>
                    <option value="spam">Spam</option>
                  </select>
                </div>
                <div className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 text-sm whitespace-pre-line">{selected.message}</div>
                {selected.replies && selected.replies.length > 0 && (
                  <div className="space-y-2">
                    <Label>Reply History</Label>
                    {selected.replies.map((r) => (
                      <div key={r.id} className="rounded-lg border border-[#E5E2D9] p-3 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[#5A6068]">
                          <span>From: {r.from_address}</span>
                          <span>
                            {r.delivery_status || "sent"} {r.sent_at ? `| ${formatDateTime(r.sent_at)}` : ""}
                          </span>
                        </div>
                        <div className="whitespace-pre-line text-[#1D2023]">{r.body_text}</div>
                      </div>
                    ))}
                  </div>
                )}
                <form onSubmit={sendReply} className="space-y-3 border-t border-[#E5E2D9] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label>Direct Reply</Label>
                    <CannedRepliesMenu
                      isAdmin
                      align="right"
                      onInsert={(tpl) => {
                        if (tpl.subject && !replySubject) setReplySubject(tpl.subject);
                        setReplyBody((prev) => (prev ? `${prev}\n\n${tpl.body_text}` : tpl.body_text));
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input value={fromAddress} onChange={(e) => setFromAddress(e.target.value)} placeholder="hello@paytrizz.com" required />
                    <Input value={replySubject} onChange={(e) => setReplySubject(e.target.value)} required placeholder="Subject" />
                  </div>
                  <Textarea value={replyBody} onChange={(e) => setReplyBody(e.target.value)} rows={4} required placeholder="Write your response..." />
                  <div className="flex justify-end">
                    <Button type="submit" variant="accent" disabled={sending}>
                      <Send className="h-3.5 w-3.5" /> {sending ? "Sending..." : "Send Reply"}
                    </Button>
                  </div>
                </form>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(delTarget)}
        onOpenChange={() => setDelTarget(null)}
        title="Delete Inquiry"
        description={`Delete ticket ${delTarget?.ticket_code}?`}
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!delTarget) return;
          await apiFetch(`/api/admin/inquiries/${delTarget.id}`, { method: "DELETE" });
          toast.success("Inquiry deleted");
          setDelTarget(null);
          await load(page, statusFilter, topicFilter, search);
        }}
      />
    </div>
  );
}

export default function AdminInquiriesPage() {
  return (
    <Suspense fallback={<div className="py-8 text-center text-sm text-[#5A6068]">Loading...</div>}>
      <InquiriesInner />
    </Suspense>
  );
}
