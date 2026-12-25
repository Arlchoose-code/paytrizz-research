"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Paperclip, Search, ShieldAlert } from "lucide-react";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type { MailMessage, PaginatedData } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatShortMailDate } from "@/lib/utils/format";
import { buildSandboxedEmailSrcDoc } from "@/lib/utils/sanitize";
import { formatBytes } from "@/components/mail/mailUtils";

interface MonitoredMailbox {
  id: number;
  address: string;
  display_name: string;
  status: string;
  owner_name: string;
  owner_email: string;
  message_count: number;
  unread_count: number;
}

export default function AdminMailMonitorPage() {
  const [mailboxes, setMailboxes] = useState<MonitoredMailbox[]>([]);
  const [boxSearch, setBoxSearch] = useState("");
  const [activeBox, setActiveBox] = useState<MonitoredMailbox | null>(null);
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [activeMsg, setActiveMsg] = useState<MailMessage | null>(null);
  const [folder, setFolder] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);

  useEffect(() => {
    apiFetch("/api/admin/mail-monitor?per_page=100")
      .then((res) => setMailboxes(unwrapList<MonitoredMailbox>(res.data)))
      .catch(() => {});
  }, []);

  const loadMessages = async (b: MonitoredMailbox, pg: number, fld: string, q: string, silent: boolean) => {
    const params = new URLSearchParams({ page: String(pg), per_page: "25" });
    if (silent) params.set("silent", "1");
    if (fld !== "all") params.set("folder", fld);
    if (q.trim()) params.set("search", q.trim());

    const res = await apiFetch<{ messages?: PaginatedData<MailMessage> }>(`/api/admin/mail-monitor/${b.id}?${params.toString()}`);
    const pag = res.data?.messages;
    setMessages(unwrapList<MailMessage>(pag));
    setLastPage(pag?.last_page || 1);
  };

  const inspectMailbox = async (b: MonitoredMailbox) => {
    setActiveBox(b);
    setActiveMsg(null);
    setPage(1);
    setFolder("all");
    setSearch("");
    await loadMessages(b, 1, "all", "", false);
  };

  const inspectMessage = async (m: MailMessage) => {
    const res = await apiFetch<MailMessage>(`/api/admin/mail-monitor/messages/${m.id}`);
    setActiveMsg(res.data || m);
  };

  return (
    <div className="space-y-5">
      <div>
        <span className="eyebrow-label mb-1 block">Compliance Oversight</span>
        <h1 className="font-serif text-3xl text-[#1D2023]">Read-Only Mail Monitor</h1>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Read-Only Audit Notice:</strong> Viewing any mailbox, message, or attachment here creates a permanent entry in <code>mail_logs</code> (recorded exactly once per action).
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[540px]">
        <div className="lg:col-span-3 rounded-xl border border-[#E5E2D9] bg-white p-3 space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#5A6068] px-2 pb-1">
            Member Mailboxes ({mailboxes.length})
          </div>
          {mailboxes.length > 6 && (
            <div className="relative px-1 pb-1.5">
              <Search className="h-3.5 w-3.5 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={boxSearch}
                onChange={(e) => setBoxSearch(e.target.value)}
                placeholder="Filter mailboxes..."
                className="h-8 pl-7 text-xs"
              />
            </div>
          )}
          {mailboxes
            .filter((b) => {
              const q = boxSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                (b.address || "").toLowerCase().includes(q) ||
                (b.owner_name || "").toLowerCase().includes(q) ||
                (b.owner_email || "").toLowerCase().includes(q)
              );
            })
            .map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => inspectMailbox(b)}
              className={`w-full text-left rounded-lg px-3 py-2.5 text-xs cursor-pointer transition-colors ${
                activeBox?.id === b.id ? "bg-[#FCCF00] text-[#1D2023] font-semibold" : "hover:bg-[#F7F6F2]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono truncate">{b.address}</span>
                {b.unread_count > 0 && (
                  <span className="rounded-full bg-[#1D2023] text-[#FCCF00] px-1.5 py-0.5 font-mono text-[10px]">
                    {b.unread_count}
                  </span>
                )}
              </div>
              <div className="opacity-75 text-[11px] mt-0.5 leading-snug">
                {b.owner_name || b.owner_email || "Member"} | {b.message_count} msgs | {b.status}
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-4 rounded-xl border border-[#E5E2D9] bg-white p-3 flex flex-col gap-2">
          <div className="font-mono text-[10px] uppercase tracking-widest text-[#5A6068] px-1">
            {activeBox ? `Messages in ${activeBox.address}` : "Select a mailbox"}
          </div>
          {activeBox && (
            <div className="flex gap-2">
              <select
                value={folder}
                onChange={(e) => {
                  const f = e.target.value;
                  setFolder(f);
                  setPage(1);
                  void loadMessages(activeBox, 1, f, search, true);
                }}
                className="h-8 rounded-md border border-[#D4D0C5] bg-white px-2 text-xs"
              >
                <option value="all">All</option>
                <option value="inbox">Inbox</option>
                <option value="sent">Sent</option>
                <option value="archive">Archive</option>
                <option value="drafts">Drafts</option>
                <option value="spam">Spam</option>
                <option value="trash">Trash</option>
              </select>
              <div className="relative flex-1">
                <Search className="h-3.5 w-3.5 text-[#8A8F98] absolute left-2 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setPage(1);
                      void loadMessages(activeBox, 1, folder, search, true);
                    }
                  }}
                  placeholder="Search & press Enter"
                  className="h-8 pl-7 text-xs"
                />
              </div>
            </div>
          )}
          <div className="flex-1 overflow-y-auto divide-y divide-[#EFECE3]">
            {messages.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => inspectMessage(m)}
                className={`w-full text-left rounded-lg p-3 cursor-pointer ${
                  activeMsg?.id === m.id ? "bg-[#FFF5C2]" : "hover:bg-[#FAFAF7]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold truncate">{m.from_name || m.from_address}</span>
                  <span className="font-mono text-[10px] text-[#5A6068] shrink-0 flex items-center gap-1">
                    {m.has_attachments && <Paperclip className="h-3 w-3" />}
                    {formatShortMailDate(m.sort_at)}
                  </span>
                </div>
                <div className="text-xs font-medium text-[#1D2023] truncate mt-0.5">{m.subject}</div>
                <div className="text-[11px] text-[#5A6068] truncate">{m.snippet}</div>
              </button>
            ))}
          </div>
          {activeBox && lastPage > 1 && (
            <div className="flex items-center justify-between border-t border-[#E5E2D9] pt-2 text-xs">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={page <= 1}
                onClick={() => {
                  const np = page - 1;
                  setPage(np);
                  void loadMessages(activeBox, np, folder, search, true);
                }}
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </Button>
              <span className="font-mono text-[11px] text-[#5A6068]">{page} / {lastPage}</span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={page >= lastPage}
                onClick={() => {
                  const np = page + 1;
                  setPage(np);
                  void loadMessages(activeBox, np, folder, search, true);
                }}
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#E5E2D9] bg-white p-4 flex flex-col gap-3">
          {!activeMsg ? (
            <div className="flex-1 flex items-center justify-center text-sm text-[#5A6068]">
              Select a message to inspect (read-only).
            </div>
          ) : (
            <>
              <div className="border-b border-[#E5E2D9] pb-3 space-y-1">
                <Badge variant="soft">Read-Only Inspection</Badge>
                <h2 className="font-serif text-xl text-[#1D2023]">{activeMsg.subject}</h2>
                <div className="text-xs text-[#5A6068]">From: {activeMsg.from_address}</div>
              </div>
              {activeMsg.body_html ? (
                <iframe
                  title="Monitored email body"
                  sandbox="allow-popups allow-popups-to-escape-sandbox"
                  srcDoc={buildSandboxedEmailSrcDoc(activeMsg.body_html, false)}
                  className="flex-1 w-full min-h-[300px] rounded-lg border border-[#E5E2D9]"
                />
              ) : (
                <pre className="whitespace-pre-wrap text-sm text-[#1D2023] font-sans">{activeMsg.body_text}</pre>
              )}
              {(activeMsg.attachments || []).length > 0 && (
                <div className="border-t border-[#E5E2D9] pt-3 space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">
                    Attachments ({activeMsg.attachments!.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeMsg.attachments!.map((att) => (
                      <a
                        key={att.id}
                        href={`/api/admin/mail-monitor/attachments/${att.id}/download`}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#D4D0C5] bg-[#FAFAF7] px-3 py-1.5 text-xs hover:border-[#1D2023]"
                      >
                        <Paperclip className="h-3.5 w-3.5 text-[#5A6068]" />
                        <span className="truncate max-w-[160px]">{att.original_name}</span>
                        <span className="font-mono text-[10px] text-[#8A8F98]">{formatBytes(att.size_bytes)}</span>
                        <Download className="h-3.5 w-3.5 text-[#5A6068]" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
