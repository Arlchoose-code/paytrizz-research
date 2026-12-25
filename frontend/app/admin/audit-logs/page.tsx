"use client";

import { useEffect, useState } from "react";
import { Download, Search } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { AuditLog, PaginatedData } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/shared/Pagination";
import { formatDateTime } from "@/lib/utils/format";

export default function AdminAuditLogsPage() {
  const [data, setData] = useState<PaginatedData<AuditLog> | null>(null);
  const [page, setPage] = useState(1);
  const [moduleFilter, setModuleFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [search, setSearch] = useState("");

  const load = async (p = page, mf = moduleFilter, af = actionFilter, q = search) => {
    const params = new URLSearchParams({ page: String(p), per_page: "25" });
    if (mf.trim()) params.set("module", mf.trim());
    if (af.trim()) params.set("action", af.trim());
    if (q.trim()) params.set("search", q.trim());
    const res = await apiFetch<PaginatedData<AuditLog>>(`/api/admin/audit-logs?${params.toString()}`);
    setData(res.data || null);
  };

  useEffect(() => {
    void load(page, moduleFilter, actionFilter, search).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const logs = data?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Security</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">System Audit Logs</h1>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={async () => {
            try {
              const params = new URLSearchParams();
              if (moduleFilter.trim()) params.set("module", moduleFilter.trim());
              if (actionFilter.trim()) params.set("action", actionFilter.trim());
              if (search.trim()) params.set("search", search.trim());
              const qs = params.toString() ? `?${params.toString()}` : "";
              const res = await fetch(`/api/admin/audit-logs/export${qs}`, { credentials: "include" });
              if (!res.ok) throw new Error("Export failed");
              const blob = await res.blob();
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "audit-logs.csv";
              a.click();
              URL.revokeObjectURL(url);
            } catch {
              toast.error("Failed to export audit logs CSV");
            }
          }}
        >
          <Download className="h-3.5 w-3.5 text-[#FCCF00]" /> Export CSV
        </Button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          void load(1, moduleFilter, actionFilter, search);
        }}
        className="flex flex-wrap gap-2 items-center"
      >
        <Input value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} placeholder="Module (e.g. settings)" className="w-44 h-9 text-xs" />
        <Input value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} placeholder="Action (e.g. update)" className="w-44 h-9 text-xs" />
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="h-4 w-4 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search description..." className="pl-9 h-9 text-xs" />
        </div>
        <Button type="submit" size="sm" variant="outline">Filter</Button>
      </form>

      <div className="rounded-xl border border-[#E5E2D9] bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
            <tr><th className="px-4 py-3 text-left">Time</th><th className="px-4 py-3 text-left">Actor</th><th className="px-4 py-3 text-left">Module</th><th className="px-4 py-3 text-left">Action</th><th className="px-4 py-3 text-left">Description</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E5E2D9]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{formatDateTime(l.created_at)}</td>
                <td className="px-4 py-3 text-xs">{l.actor?.email || "system"}</td>
                <td className="px-4 py-3"><Badge variant="soft">{l.module}</Badge></td>
                <td className="px-4 py-3 font-mono text-xs">{l.action}</td>
                <td className="px-4 py-3 text-xs text-[#5A6068]">{l.description}</td>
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
