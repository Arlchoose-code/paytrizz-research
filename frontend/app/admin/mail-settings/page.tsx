"use client";

import React, { useEffect, useState } from "react";
import { Activity, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { DNSCheckResult, ReservedMailName } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/card";

interface BoxSummary {
  id: number;
  address: string;
  display_name: string;
  owner_type: string;
  owner_name: string;
  status: string;
  is_default: boolean;
}

export default function AdminMailSettingsPage() {
  const [reserved, setReserved] = useState<ReservedMailName[]>([]);
  const [mailboxes, setMailboxes] = useState<BoxSummary[]>([]);
  const [mailDomain, setMailDomain] = useState("paytrizz.com");
  const [awsRegion, setAwsRegion] = useState("ap-southeast-1");
  const [sesConfigured, setSesConfigured] = useState(false);
  const [quota, setQuota] = useState("2");
  const [retention, setRetention] = useState("30");
  const [newName, setNewName] = useState("");
  const [reason, setReason] = useState("");
  const [dnsResult, setDnsResult] = useState<DNSCheckResult | null>(null);
  const [checkingDns, setCheckingDns] = useState(false);

  const runDnsCheck = async () => {
    setCheckingDns(true);
    try {
      const res = await apiFetch<DNSCheckResult>("/api/admin/mail-settings/dns-check");
      setDnsResult(res.data || null);
      toast.success("DNS check completed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "DNS check failed");
    } finally {
      setCheckingDns(false);
    }
  };

  const load = async () => {
    const res = await apiFetch<{
      mail_domain?: string;
      aws_region?: string;
      ses_configured?: boolean;
      settings?: Record<string, string>;
      reserved_names?: ReservedMailName[];
      mailboxes?: BoxSummary[];
    }>("/api/admin/mail-settings");
    setMailDomain(res.data?.mail_domain || "paytrizz.com");
    setAwsRegion(res.data?.aws_region || "ap-southeast-1");
    setSesConfigured(Boolean(res.data?.ses_configured));
    setQuota(res.data?.settings?.mail_max_mailboxes_per_member || "2");
    setRetention(res.data?.settings?.mail_deleted_retention_days || "30");
    setReserved(res.data?.reserved_names || []);
    setMailboxes(res.data?.mailboxes || []);
  };

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  const addReserved = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/reserved-mail-names", {
        method: "POST",
        body: JSON.stringify({ local_part: newName.trim().toLowerCase(), reason }),
      });
      setNewName("");
      setReason("");
      toast.success("Reserved name added");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Domain Governance</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Mail Settings & Reserved Names</h1>
        </div>
        <Button type="button" variant="accent" size="sm" onClick={runDnsCheck} disabled={checkingDns}>
          <Activity className="h-4 w-4" />
          {checkingDns ? "Checking DNS..." : "Check Domain DNS"}
        </Button>
      </div>

      {dnsResult && (
        <div className="rounded-xl border border-[#E5E2D9] bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl text-[#1D2023]">DNS Health ({dnsResult.domain})</h2>
            <span className="font-mono text-[11px] text-[#5A6068]">Region: {dnsResult.aws_region}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {dnsResult.records.map((rec) => (
              <div key={rec.type} className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#1D2023]">{rec.type} · {rec.host}</span>
                  <Badge variant={rec.status === "ok" ? "success" : rec.status === "warning" ? "warning" : "danger"}>
                    {rec.status}
                  </Badge>
                </div>
                <p className="text-xs text-[#5A6068]">{rec.message}</p>
                {rec.values && rec.values.length > 0 && (
                  <pre className="rounded bg-white border border-[#E5E2D9] p-2 font-mono text-[10px] text-[#1D2023] overflow-x-auto">
                    {rec.values.join("\n")}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E5E2D9] bg-white p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">Mail Domain</div>
          <div className="font-mono text-sm font-semibold text-[#1D2023] mt-1">{mailDomain}</div>
        </div>
        <div className="rounded-xl border border-[#E5E2D9] bg-white p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">AWS Region</div>
          <div className="font-mono text-sm font-semibold text-[#1D2023] mt-1">{awsRegion}</div>
        </div>
        <div className="rounded-xl border border-[#E5E2D9] bg-white p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">AWS SES Status</div>
          <div className="mt-1">
            <Badge variant={sesConfigured ? "success" : "warning"}>
              {sesConfigured ? "Configured" : "Not Configured"}
            </Badge>
          </div>
        </div>
        <div className="rounded-xl border border-[#E5E2D9] bg-white p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">Member Policy</div>
          <div className="text-xs text-[#1D2023] mt-1">
            <strong>{quota}</strong> mailboxes max | <strong>{retention}d</strong> quarantine
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#E5E2D9] bg-white p-5 space-y-4">
        <h2 className="font-serif text-xl">Reserved Local-Parts</h2>
        <form onSubmit={addReserved} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-4 space-y-1"><Label>Local Part</Label><Input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="billing" /></div>
          <div className="sm:col-span-6 space-y-1"><Label>Reason</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Company system address" /></div>
          <Button type="submit" variant="accent" className="sm:col-span-2"><Plus className="h-4 w-4" /> Reserve</Button>
        </form>
        <div className="flex flex-wrap gap-2">
          {reserved.map((r) => (
            <span key={r.id} className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D0C5] bg-[#FAFAF7] px-3 py-1 font-mono text-xs">
              {r.local_part}
              <button
                type="button"
                aria-label={`Remove ${r.local_part}`}
                className="text-red-600 hover:text-red-800 cursor-pointer"
                onClick={async () => { await apiFetch(`/api/admin/reserved-mail-names/${r.id}`, { method: "DELETE" }); toast.success("Removed"); await load(); }}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[#E5E2D9] bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
            <tr>
              <th className="px-4 py-3 text-left">Address</th>
              <th className="px-4 py-3 text-left">Display Name</th>
              <th className="px-4 py-3 text-left">Owner</th>
              <th className="px-4 py-3 text-left">Type</th>
              <th className="px-4 py-3 text-left">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E2D9]">
            {mailboxes.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-sm text-[#5A6068]">No mailboxes yet.</td>
              </tr>
            ) : (
              mailboxes.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3 font-mono text-xs">{b.address}</td>
                  <td className="px-4 py-3">{b.display_name}</td>
                  <td className="px-4 py-3 text-xs text-[#5A6068]">{b.owner_name}</td>
                  <td className="px-4 py-3"><Badge variant="soft">{b.owner_type}</Badge></td>
                  <td className="px-4 py-3"><Badge variant={b.status === "active" ? "success" : "danger"}>{b.status}</Badge></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
