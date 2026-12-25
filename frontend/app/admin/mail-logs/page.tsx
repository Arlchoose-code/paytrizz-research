"use client";

import { useEffect, useState } from "react";
import { Download, Search } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { MailLog, PaginatedData } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/shared/Pagination";
import { formatDateTime } from "@/lib/utils/format";

export default function AdminMailLogsPage() {
  const [data, setData] = useState<PaginatedData<MailLog> | null>(null);
  const [page, setPage] = useState(1);
  const [eventFilter, setEventFilter] = useState("all");
  const [search, setSearch] = useState("");

  const load = async (p = page, ev = eventFilter, q = search) => {
    const params = new URLSearchParams({ page: String(p), per_page: "25" });
    if (ev !== "all") params.set("event", ev);
    if (q.trim()) params.set("search", q.trim());
    const res = await apiFetch<PaginatedData<MailLog>>(`/api/admin/mail-logs?${params.toString()}`);
    setData(res.data || null);
  };

  useEffect(() => {
    void load(page, eventFilter, search).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, eventFilter]);

  const logs = data?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Audit Trail</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Mail Access Logs</h1>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={async () => {
            try {
              const params = new URLSearchParams();
              if (eventFilter !== "all") params.set("event", eventFilter);
              if (search.trim()) params.set("search", search.trim());
              const res = await fetch(`/api/admin/mail-logs/export${params.toString() ? `?${params.toString()}` : ""}`, { credentials: "include" });
              if (!res.ok) throw new Error("Export failed");
              const blob = await res.blob();
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "mail-access-logs.csv";
              a.click();
              URL.revokeObjectURL(url);
            } catch {
              toast.error("Failed to export CSV");
            }
          }}
        >
          <Download className="h-3.5 w-3.5 text-[#FCCF00]" /> Export CSV
        </Button>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <select
          value={eventFilter}
          onChange={(e) => { setPage(1); setEventFilter(e.target.value); }}
          className="h-9 rounded-md border border-[#D4D0C5] bg-white px-3 text-xs"
        >
          <option value="all">All Events</option>
          <option value="created_mailbox">Created Mailbox</option>
          <option value="deleted_mailbox">Deleted Mailbox</option>
          <option value="restored_mailbox">Restored Mailbox</option>
          <option value="opened_mailbox">Opened Mailbox</option>
          <option value="viewed_message">Viewed Message</option>
          <option value="downloaded_attachment">Downloaded Attachment</option>
          <option value="sent_mail">Sent Mail</option>
          <option value="blocked_sender">Blocked Sender</option>
          <option value="unsubscribed">Unsubscribed</option>
        </select>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); void load(1, eventFilter, search); }} className="flex gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search mailbox address..." className="pl-9" />
          </div>
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </div>

      <div className="rounded-xl border border-[#E5E2D9] bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
            <tr><th className="px-4 py-3 text-left">Time</th><th className="px-4 py-3 text-left">Actor</th><th className="px-4 py-3 text-left">Event</th><th className="px-4 py-3 text-left">Mailbox</th><th className="px-4 py-3 text-left">IP</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E5E2D9]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{formatDateTime(l.created_at)}</td>
                <td className="px-4 py-3 text-xs">{l.actor?.email || `#${l.actor_user_id || "-"}`}</td>
                <td className="px-4 py-3"><Badge variant="soft">{l.event}</Badge></td>
                <td className="px-4 py-3 font-mono text-xs">{l.mailbox_address || "-"}</td>
                <td className="px-4 py-3 font-mono text-xs text-[#5A6068]">{l.ip || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && (
        <Pagination currentPage={data.current_page} lastPage={data.last_page} total={data.total} perPage={data.per_page} onPageChange={setPage} />
      )}
    </div>
  );
}
