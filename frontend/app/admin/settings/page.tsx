"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import { parseJsonSetting } from "@/lib/utils/format";
import type { SiteSetting } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/card";
import { ImagePickerDialog } from "@/components/shared/ImagePickerDialog";

const IMAGE_KEYS = new Set(["logo_url", "logo_dark_url", "favicon_url", "og_default_image"]);

const GROUP_LABELS: Record<string, { title: string; description: string }> = {
  general: {
    title: "General & Brand",
    description: "Core brand identity, contact details, logos, and browser tab title formatting.",
  },
  features: {
    title: "Features & Availability",
    description: "Control public site availability and form bot protection.",
  },
  notifications: {
    title: "Inquiry Notifications",
    description: "Optional email alert when a visitor submits the Contact form (separate from company webmail).",
  },
  seo: {
    title: "SEO & Search Indexing",
    description: "Control default social share images and which public sections search engines may index.",
  },
  mail: {
    title: "Mail Policies",
    description: "Governance defaults for member @paytrizz.com mailboxes (no hourly send cap for internal accounts).",
  },
};

const SETTING_META: Record<string, { label: string; help: string }> = {
  site_name: { label: "Site Name", help: "Displayed in the navbar, footer, emails, and browser tab suffix." },
  site_tagline: { label: "Site Tagline", help: "Short descriptor shown on the footer and homepage SEO title." },
  site_description: { label: "Site Description", help: "Default meta description used across search engines." },
  site_url: { label: "Canonical Site URL", help: "Full public base URL (e.g., https://paytrizz.com) used in sitemap, canonical tags, and JSON-LD." },
  title_separator: { label: "Title Separator", help: "Character placed between page title and site name. Spacing is added automatically." },
  meta_keywords: { label: "Meta Keywords", help: "Comma-separated keywords added to root site metadata." },
  footer_copyright: { label: "Footer Copyright", help: "Copyright line shown at the bottom of public pages." },
  logo_url: { label: "Primary Logo (Light Mode)", help: "Shown in the public navbar and light backgrounds." },
  logo_dark_url: { label: "Logo (Dark Background)", help: "Shown inside the dark public footer." },
  favicon_url: { label: "Favicon", help: "Small square icon shown in browser tabs." },
  contact_email: { label: "Public Contact Email", help: "Displayed on the Contact page and footer." },
  contact_phone: { label: "Public Contact Phone", help: "Optional phone number displayed on the Contact page." },
  contact_address: { label: "Lab Location / Address", help: "Displayed on the Contact page and Organization schema." },
  feature_turnstile: { label: "Cloudflare Turnstile Protection", help: "Requires NEXT_PUBLIC_TURNSTILE_SITE_KEY on frontend and Turnstile secret on backend before enabling." },
  maintenance_mode: { label: "Maintenance Mode", help: "Shows a Maintenance page to public visitors while Admin, Member Portal, Webmail, and Login stay accessible." },
  notify_admin_on_inquiry: { label: "Email Alert on New Inquiry", help: "When turned on, sends an alert to the notification email below whenever /contact is submitted." },
  inquiry_notification_email: { label: "Inquiry Alert Recipient Email", help: "External or admin email address that receives new Contact inquiry alerts (keeps company inbox clean)." },
  og_default_image: { label: "Default Social Share Image (OG)", help: "Fallback 1200x630 preview image when a page or article has no custom cover or OG image." },
  robots_allow_ai_crawler: { label: "Allow AI Research Crawlers", help: "Permits AI indexing bots inside robots.txt." },
  robots_index_models: { label: "Index AI Models", help: "Allow search engines to index /models and individual model cards." },
  robots_index_work: { label: "Index Applied Work", help: "Allow search engines to index /work and case study pages." },
  robots_index_research: { label: "Index Research Articles", help: "Allow search engines to index /research papers and articles." },
  robots_index_newsroom: { label: "Index Newsroom", help: "Allow search engines to index /newsroom announcements." },
  robots_index_team: { label: "Index Team Profiles", help: "Allow search engines to index /team and member profile pages." },
  mail_max_mailboxes_per_member: { label: "Max Mailboxes per Member", help: "Maximum active @paytrizz.com addresses each member can self-create." },
  mail_deleted_retention_days: { label: "Deleted Mailbox Quarantine (Days)", help: "Number of days a deleted mailbox stays recoverable before permanent removal." },
};

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<SiteSetting[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ values?: Record<string, string>; items?: SiteSetting[] }>(
        "/api/admin/settings"
      );
      const items = res.data?.items || [];
      const valMap = res.data?.values || {};
      setSettings(items);
      const merged: Record<string, string> = {};
      for (const s of items) {
        merged[s.key] =
          valMap[s.key] !== undefined
            ? String(valMap[s.key])
            : String(parseJsonSetting<unknown>(s.value, s.value));
      }
      setValues(merged);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const saveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payloadMap: Record<string, string> = {};
      for (const s of settings) {
        payloadMap[s.key] = values[s.key] ?? "";
      }
      await apiFetch("/api/admin/settings/bulk", {
        method: "PUT",
        body: JSON.stringify({ settings: payloadMap }),
      });
      toast.success("All settings saved successfully");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const orderedGroups = ["general", "features", "notifications", "seo", "mail"].filter((g) =>
    settings.some((s) => s.group === g)
  );
  const extraGroups = Array.from(new Set(settings.map((s) => s.group))).filter(
    (g) => !orderedGroups.includes(g)
  );
  const groups = [...orderedGroups, ...extraGroups];

  const getLabel = (key: string) =>
    SETTING_META[key]?.label ||
    key.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());

  const previewSep = (values.title_separator || "|").trim() || "|";
  const previewSite = (values.site_name || "PayTrizz Research").trim();

  return (
    <form onSubmit={saveAll} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Configuration</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Site Settings</h1>
        </div>
        <Button type="submit" variant="accent" disabled={saving || loading || settings.length === 0}>
          {saving ? "Saving..." : "Save All Changes"}
        </Button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-[#E5E2D9] bg-white p-10 text-center text-sm text-[#5A6068]">
          Loading settings...
        </div>
      ) : settings.length === 0 ? (
        <div className="rounded-xl border border-[#E5E2D9] bg-white p-10 text-center text-sm text-[#5A6068]">
          No settings found.
        </div>
      ) : (
        groups.map((grp) => {
          const info = GROUP_LABELS[grp] || { title: grp, description: "" };
          return (
            <div key={grp} className="rounded-xl border border-[#E5E2D9] bg-white p-6 space-y-5">
              <div className="border-b border-[#E5E2D9] pb-2">
                <h2 className="font-serif text-xl capitalize text-[#1D2023]">{info.title}</h2>
                {info.description && <p className="text-xs text-[#5A6068] mt-0.5">{info.description}</p>}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {settings
                  .filter((s) => s.group === grp)
                  .map((s) => {
                    const val = values[s.key] ?? "";
                    const isBool = s.type === "boolean";
                    const isNum = s.type === "number";
                    const isImg = IMAGE_KEYS.has(s.key);
                    const help = SETTING_META[s.key]?.help;

                    if (isBool) {
                      const checked = val.toLowerCase() === "true" || val === "1";
                      return (
                        <div
                          key={s.key}
                          className="flex items-start justify-between gap-4 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] px-4 py-3.5"
                        >
                          <div className="space-y-0.5">
                            <div className="text-sm font-medium text-[#1D2023]">{getLabel(s.key)}</div>
                            {help && <p className="text-xs text-[#5A6068] leading-snug">{help}</p>}
                            {s.key === "feature_turnstile" && checked && !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
                              <p className="text-[11px] font-medium text-amber-700 pt-1">
                                Note: NEXT_PUBLIC_TURNSTILE_SITE_KEY is not set in this environment.
                              </p>
                            )}
                          </div>
                          <Switch
                            checked={checked}
                            onCheckedChange={(next) =>
                              setValues({ ...values, [s.key]: next ? "true" : "false" })
                            }
                          />
                        </div>
                      );
                    }

                    if (isImg) {
                      const imgPreset =
                        s.key === "logo_dark_url"
                          ? "logo_dark"
                          : s.key === "favicon_url"
                          ? "favicon"
                          : s.key === "og_default_image"
                          ? "og"
                          : "logo";
                      return (
                        <div key={s.key} className="space-y-2">
                          <Label htmlFor={`set-${s.key}`}>{getLabel(s.key)}</Label>
                          <ImagePickerDialog
                            label={getLabel(s.key)}
                            endpoint="/api/admin/media"
                            module="setting"
                            cropPreset={imgPreset}
                            mediaId={val ? 1 : null}
                            previewUrl={val || null}
                            onChange={(media) =>
                              setValues({ ...values, [s.key]: media?.path_original || "" })
                            }
                          />
                          <Input
                            id={`set-${s.key}`}
                            value={val}
                            onChange={(e) => setValues({ ...values, [s.key]: e.target.value })}
                            placeholder="/storage/media/setting/..."
                            className="font-mono text-xs"
                          />
                          {help && <p className="text-[11px] text-[#8A8F98]">{help}</p>}
                        </div>
                      );
                    }

                    return (
                      <div key={s.key} className="space-y-1.5">
                        <Label htmlFor={`set-${s.key}`}>{getLabel(s.key)}</Label>
                        <Input
                          id={`set-${s.key}`}
                          type={isNum ? "number" : "text"}
                          value={val}
                          onChange={(e) => setValues({ ...values, [s.key]: e.target.value })}
                        />
                        {s.key === "title_separator" && (
                          <p className="text-[11px] font-mono text-[#1D2023]">
                            Preview: Page Title {previewSep} {previewSite}
                          </p>
                        )}
                        {help && <p className="text-[11px] text-[#8A8F98]">{help}</p>}
                      </div>
                    );
                  })}
              </div>
            </div>
          );
        })
      )}
    </form>
  );
}
