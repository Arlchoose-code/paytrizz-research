"use client";

import React, { useEffect, useState } from "react";
import { RotateCw, Send, Search } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type { EmailOutbox, EmailTemplate, PaginatedData } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/card";
import { Pagination } from "@/components/shared/Pagination";
import { formatDateTime, parseJsonSetting } from "@/lib/utils/format";
import { buildSandboxedEmailSrcDoc } from "@/lib/utils/sanitize";

export default function AdminEmailsPage() {
  const [tab, setTab] = useState<"templates" | "outbox">("templates");
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [outboxData, setOutboxData] = useState<PaginatedData<EmailOutbox> | null>(null);
  const [outboxPage, setOutboxPage] = useState(1);
  const [outboxStatus, setOutboxStatus] = useState("all");
  const [outboxSearch, setOutboxSearch] = useState("");

  const [selected, setSelected] = useState<EmailTemplate | null>(null);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [testEmail, setTestEmail] = useState("");
  const [testing, setTesting] = useState(false);

  const loadTemplates = async () => {
    const tRes = await apiFetch("/api/admin/email-templates");
    const tList = unwrapList<EmailTemplate>(tRes.data);
    setTemplates(tList);
    if (tList.length > 0 && !selected) {
      pick(tList[0]);
    }
  };

  const loadOutbox = async (p = outboxPage, st = outboxStatus, q = outboxSearch) => {
    const params = new URLSearchParams({ page: String(p), per_page: "20" });
    if (st !== "all") params.set("status", st);
    if (q.trim()) params.set("search", q.trim());
    const oRes = await apiFetch<PaginatedData<EmailOutbox>>(`/api/admin/email-outbox?${params.toString()}`);
    setOutboxData(oRes.data || null);
  };

  const pick = (t: EmailTemplate) => {
    setSelected(t);
    setName(t.name);
    setSubject(t.subject);
    setBodyHtml(t.body_html);
    setBodyText(t.body_text);
    setIsActive(t.is_active);
  };

  useEffect(() => {
    void loadTemplates().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void loadOutbox(outboxPage, outboxStatus, outboxSearch).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outboxPage, outboxStatus]);

  const saveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiFetch(`/api/admin/email-templates/${selected.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name,
          subject,
          body_html: bodyHtml,
          body_text: bodyText,
          is_active: isActive,
        }),
      });
      toast.success("Template updated");
      await loadTemplates();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save template");
    }
  };

  const sendTest = async () => {
    if (!selected || !testEmail.trim()) {
      toast.error("Enter a recipient email address first");
      return;
    }
    setTesting(true);
    try {
      await apiFetch(`/api/admin/email-templates/${selected.id}/test`, {
        method: "POST",
        body: JSON.stringify({ to_email: testEmail.trim() }),
      });
      toast.success(`Test email queued for ${testEmail.trim()}`);
      await loadOutbox(1, outboxStatus, outboxSearch);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Test send failed");
    } finally {
      setTesting(false);
    }
  };

  const vars: string[] = selected
    ? Array.isArray(selected.variables_json)
      ? selected.variables_json
      : parseJsonSetting<string[]>(selected.variables_json as string, [])
    : [];

  const outbox = outboxData?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Transactional System Mail</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Email Templates & Outbox</h1>
        </div>
        <div className="flex gap-1.5">
          <Button size="sm" variant={tab === "templates" ? "default" : "outline"} onClick={() => setTab("templates")}>
            Templates ({templates.length})
          </Button>
          <Button size="sm" variant={tab === "outbox" ? "default" : "outline"} onClick={() => setTab("outbox")}>
            Outbox ({outboxData?.total ?? outbox.length})
          </Button>
        </div>
      </div>

      {tab === "templates" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 rounded-xl border border-[#E5E2D9] bg-white p-3 space-y-1">
            {templates.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => pick(t)}
                className={`w-full text-left rounded-lg px-3 py-2.5 text-sm cursor-pointer ${
                  selected?.id === t.id ? "bg-[#FCCF00] text-[#1D2023] font-semibold" : "hover:bg-[#F7F6F2]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">{t.name}</span>
                  {!t.is_active && <Badge variant="soft">Off</Badge>}
                </div>
                <div className="font-mono text-[10px] opacity-65">{t.key}</div>
              </button>
            ))}
          </div>

          {selected && (
            <form onSubmit={saveTemplate} className="lg:col-span-8 rounded-xl border border-[#E5E2D9] bg-white p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div className="space-y-1.5">
                  <Label>Template Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <label className="flex items-center justify-between rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] px-3 h-10 text-sm">
                  <span>Active</span>
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                </label>
              </div>
              <div className="space-y-1.5"><Label>Subject</Label><Input value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
              {vars.length > 0 && (
                <div className="space-y-1">
                  <Label className="text-xs text-[#5A6068]">Available Variables</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {vars.map((v) => (
                      <code key={v} className="rounded bg-[#F7F6F2] border border-[#E5E2D9] px-2 py-0.5 font-mono text-[11px] text-[#1D2023]">
                        {`{{${v}}}`}
                      </code>
                    ))}
                  </div>
                </div>
              )}
              <div className="space-y-1.5"><Label>HTML Body</Label><Textarea value={bodyHtml} onChange={(e) => setBodyHtml(e.target.value)} rows={6} className="font-mono text-xs" /></div>
              <div className="space-y-1.5"><Label>Plain Text Body</Label><Textarea value={bodyText} onChange={(e) => setBodyText(e.target.value)} rows={4} className="font-mono text-xs" /></div>
              <div className="space-y-1.5">
                <Label>Sandboxed Preview</Label>
                <iframe
                  title="Email template preview"
                  sandbox="allow-popups allow-popups-to-escape-sandbox"
                  srcDoc={buildSandboxedEmailSrcDoc(bodyHtml, false)}
                  className="w-full h-56 rounded-lg border border-[#E5E2D9] bg-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E2D9] pt-4">
                <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                  <Input
                    type="email"
                    placeholder="Test recipient email..."
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    className="h-9"
                  />
                  <Button type="button" size="sm" variant="outline" onClick={sendTest} disabled={testing}>
                    <Send className="h-3.5 w-3.5" /> {testing ? "Sending..." : "Test Send"}
                  </Button>
                </div>
                <Button type="submit" variant="accent">Save Template</Button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="flex flex-wrap gap-1.5">
              {["all", "pending", "sending", "sent", "failed"].map((st) => (
                <Button key={st} size="sm" variant={outboxStatus === st ? "default" : "outline"} onClick={() => { setOutboxPage(1); setOutboxStatus(st); }} className="capitalize">
                  {st}
                </Button>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); setOutboxPage(1); void loadOutbox(1, outboxStatus, outboxSearch); }} className="flex gap-2 max-w-md flex-1">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2" />
                <Input value={outboxSearch} onChange={(e) => setOutboxSearch(e.target.value)} placeholder="Search recipient or subject..." className="pl-9" />
              </div>
              <Button type="submit" variant="outline">Search</Button>
            </form>
          </div>

          <div className="rounded-xl border border-[#E5E2D9] bg-white overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
                <tr>
                  <th className="px-4 py-3 text-left">Recipient</th>
                  <th className="px-4 py-3 text-left">Subject</th>
                  <th className="px-4 py-3 text-left">Attempts</th>
                  <th className="px-4 py-3 text-left">Status / Error</th>
                  <th className="px-4 py-3 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2D9]">
                {outbox.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3 font-mono text-xs">{o.to_email}</td>
                    <td className="px-4 py-3 text-[#1D2023]">{o.subject}</td>
                    <td className="px-4 py-3 font-mono text-xs">{o.attempts} / {o.max_attempts}</td>
                    <td className="px-4 py-3 space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={o.status === "sent" ? "success" : o.status === "failed" ? "danger" : "warning"}>{o.status}</Badge>
                        {(o.status === "failed" || (o.status as string) === "sending") && (
                          <Button
                            size="icon"
                            variant="ghost"
                            title={o.status === "failed" ? "Retry" : "Retry stuck email (>5m)"}
                            onClick={async () => {
                              try {
                                await apiFetch(`/api/admin/email-outbox/${o.id}/retry`, { method: "POST" });
                                toast.success("Queued for retry");
                                await loadOutbox();
                              } catch (err) {
                                toast.error(err instanceof Error ? err.message : "Could not retry email");
                              }
                            }}
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                      {o.last_error && <div className="text-[11px] text-red-700 max-w-xs truncate" title={o.last_error}>{o.last_error}</div>}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#5A6068]">{formatDateTime(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {outboxData && (
            <Pagination currentPage={outboxData.current_page} lastPage={outboxData.last_page} total={outboxData.total} perPage={outboxData.per_page} onPageChange={setOutboxPage} />
          )}
        </div>
      )}
    </div>
  );
}
