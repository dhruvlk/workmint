"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Save } from "lucide-react";
import { saveSeoAction, saveSettingsAction } from "@/app/admin/_actions/settings";
import { FieldControl } from "@/components/admin/entity-form";
import type { FieldDef } from "@/lib/admin/fields";
import { Button } from "@/components/ui/button";
import { FieldError, FieldHint, Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const url = (name: string, label: string): FieldDef => ({ name, label, type: "url" });

export const SETTINGS_FIELDS: Record<string, FieldDef[]> = {
  general: [
    { name: "site_name", label: "Site name", type: "text", required: true },
    { name: "tagline", label: "Tagline", type: "text" },
    { name: "description", label: "Short description", type: "textarea", span: 2, rows: 3 },
    { name: "contact_email", label: "Contact email", type: "email" },
    { name: "advertising_email", label: "Advertising email", type: "email" },
    { name: "phone", label: "Phone", type: "text" },
    { name: "address", label: "Address", type: "text" },
  ],
  hero: [
    { name: "eyebrow", label: "Eyebrow", type: "text" },
    { name: "show_3d", label: "Show hero photograph", type: "switch" },
    { name: "headline", label: "Headline", type: "text", span: 2, hint: "The last two words are set in italic." },
    { name: "subheading", label: "Subheading", type: "textarea", span: 2, rows: 3 },
    { name: "primary_cta_label", label: "Primary button label", type: "text" },
    { name: "primary_cta_href", label: "Primary button link", type: "text" },
    { name: "secondary_cta_label", label: "Secondary button label", type: "text" },
    { name: "secondary_cta_href", label: "Secondary button link", type: "text" },
    { name: "image_url", label: "Hero photograph", type: "image", span: 2, hint: "A landscape editorial photo, at least 1600px wide. Leave empty to show the lead story's cover." },
    { name: "image_alt", label: "Photograph description (alt text)", type: "text" },
    { name: "image_caption", label: "Photograph caption / credit", type: "text" },
  ],
  social: [url("x", "X"), url("linkedin", "LinkedIn"), url("instagram", "Instagram"), url("facebook", "Facebook"), url("youtube", "YouTube"), url("threads", "Threads")],
  footer: [
    { name: "about", label: "Footer about text", type: "textarea", span: 2, rows: 3 },
    { name: "copyright", label: "Copyright holder", type: "text" },
  ],
  comments: [
    { name: "enabled", label: "Comments enabled site-wide", type: "switch" },
    { name: "moderation", label: "Moderation", type: "select", required: true, options: [{ value: "manual", label: "Hold every comment for review" }, { value: "auto_approve", label: "Publish immediately (spam filters still apply)" }] },
    { name: "max_links", label: "Max links before marking as spam", type: "number", min: 0, max: 20 },
    { name: "blocked_words", label: "Blocked words / phrases", type: "tags", span: 2, hint: "Comments containing any of these go straight to spam." },
  ],
  newsletter: [
    { name: "enabled", label: "Newsletter sign-ups enabled", type: "switch" },
    { name: "double_opt_in", label: "Double opt-in (requires email provider)", type: "switch" },
    { name: "welcome_enabled", label: "Send welcome email", type: "switch" },
    { name: "headline", label: "Headline", type: "text" },
    { name: "description", label: "Description", type: "textarea", span: 2, rows: 2 },
    { name: "from_name", label: "From name", type: "text" },
    { name: "from_email", label: "From email", type: "email", hint: "Must be on a domain verified in Resend" },
    { name: "reply_to", label: "Reply-to email", type: "email" },
    { name: "consent_text", label: "Consent checkbox text", type: "textarea", span: 2, rows: 2 },
  ],
  sponsored: [
    { name: "label", label: "Sponsored label", type: "text", required: true },
    { name: "default_position", label: "Default disclosure position", type: "select", required: true, options: [{ value: "top", label: "Top" }, { value: "bottom", label: "Bottom" }, { value: "both", label: "Both" }] },
    { name: "default_disclosure", label: "Default disclosure text", type: "textarea", span: 2, rows: 3, hint: "{sponsor} is replaced with the sponsor’s name." },
  ],
  integrations: [
    { name: "consent_required", label: "Require cookie consent before loading these tools", type: "switch", span: 2 },
    { name: "ga4_measurement_id", label: "Google Analytics 4 measurement ID", type: "text", placeholder: "G-XXXXXXXXXX" },
    { name: "gtm_container_id", label: "Google Tag Manager container ID", type: "text", placeholder: "GTM-XXXXXXX" },
    { name: "google_ads_id", label: "Google Ads ID", type: "text", placeholder: "AW-123456789" },
    { name: "google_ads_conversion_label", label: "Google Ads conversion label", type: "text" },
    { name: "meta_pixel_id", label: "Meta Pixel ID", type: "text" },
    { name: "clarity_project_id", label: "Microsoft Clarity project ID", type: "text" },
    { name: "adsense_client_id", label: "Google AdSense publisher ID", type: "text", placeholder: "ca-pub-1234567890123456" },
  ],
};

export function SettingsForm({ group, initial }: { group: string; initial: Record<string, unknown> }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, start] = useTransition();
  const fields = SETTINGS_FIELDS[group];
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await saveSettingsAction(group, values);
      setErrors(r.errors ?? {});
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
      router.refresh();
    });
  };
  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6 rounded-[var(--radius-card)] border border-border bg-surface p-6" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.name} className={cn("space-y-1.5", f.span === 2 && "sm:col-span-2", f.type === "switch" && "flex items-center justify-between gap-4 space-y-0 rounded-xl border border-border px-3.5 py-2")}>
            <Label htmlFor={`f-${f.name}`}>{f.label}</Label>
            <FieldControl f={f} value={values[f.name]} values={values} set={(v) => setValues((p) => ({ ...p, [f.name]: v }))} error={errors[f.name]?.[0]} />
            {f.hint && f.type !== "switch" && <FieldHint>{f.hint}</FieldHint>}
            <FieldError>{errors[f.name]?.[0]}</FieldError>
          </div>
        ))}
      </div>
      <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Save />} Save</Button></div>
    </form>
  );
}

export function HomepageSectionsForm({ initial }: { initial: { key: string; title: string; enabled: boolean }[] }) {
  const router = useRouter();
  const [sections, setSections] = useState(initial);
  const [pending, start] = useTransition();
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= sections.length) return;
    const next = [...sections];
    [next[i], next[j]] = [next[j], next[i]];
    setSections(next);
  };
  return (
    <div className="max-w-3xl rounded-[var(--radius-card)] border border-border bg-surface p-6">
      <p className="mb-4 text-sm text-muted">Reorder, rename or hide homepage sections. The hero always appears first.</p>
      <ol className="space-y-2">
        {sections.map((s, i) => (
          <li key={s.key} className={cn("flex items-center gap-3 rounded-xl border border-border p-2.5", !s.enabled && "opacity-60")}>
            <div className="flex flex-col">
              <Button type="button" size="icon-sm" variant="ghost" onClick={() => move(i, -1)} aria-label={`Move ${s.title} up`}><ArrowUp /></Button>
              <Button type="button" size="icon-sm" variant="ghost" onClick={() => move(i, 1)} aria-label={`Move ${s.title} down`}><ArrowDown /></Button>
            </div>
            <span className="w-28 shrink-0 font-mono text-xs text-subtle">{s.key}</span>
            <Input value={s.title} onChange={(e) => setSections(sections.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} aria-label={`Title for ${s.key}`} />
            <Switch checked={s.enabled} onCheckedChange={(v) => setSections(sections.map((x, k) => (k === i ? { ...x, enabled: v } : x)))} aria-label={`Show ${s.title}`} />
          </li>
        ))}
      </ol>
      <div className="mt-5 flex justify-end">
        <Button disabled={pending} onClick={() => start(async () => { const r = await saveSettingsAction("homepage", { sections }); if (r.ok) toast.success(r.message); else toast.error(r.message); router.refresh(); })}>
          {pending ? <Loader2 className="animate-spin" /> : <Save />} Save layout
        </Button>
      </div>
    </div>
  );
}

const SEO_FIELDS: FieldDef[] = [
  { name: "site_title", label: "Site title", type: "text", required: true },
  { name: "title_template", label: "Title template", type: "text", hint: "%s is replaced with the page title, e.g. “%s · Workmint”" },
  { name: "site_description", label: "Default meta description", type: "textarea", span: 2, rows: 2, max: 160 },
  { name: "default_keywords", label: "Default keywords", type: "tags", span: 2 },
  { name: "home_seo_title", label: "Homepage SEO title", type: "text", span: 2, max: 60 },
  { name: "home_meta_description", label: "Homepage meta description", type: "textarea", span: 2, rows: 2, max: 160 },
  { name: "canonical_base_url", label: "Canonical base URL", type: "url", hint: "e.g. https://www.workmint.com — used for canonicals, sitemap and OG URLs" },
  { name: "twitter_handle", label: "X / Twitter handle", type: "text", placeholder: "@workmint" },
  { name: "default_og_image", label: "Default OG image (1200×630)", type: "image", hint: "Leave empty to use the generated branded image" },
  { name: "organization_logo", label: "Organisation logo (for schema)", type: "image" },
  { name: "organization_name", label: "Organisation name", type: "text" },
  { name: "index_site", label: "Allow search engines to index the site", type: "switch" },
  { name: "google_verification", label: "Google Search Console verification code", type: "text", hint: "Only the content value of the meta tag" },
  { name: "bing_verification", label: "Bing Webmaster verification code", type: "text" },
];

export function SeoForm({ initial }: { initial: Record<string, unknown> }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveSeoAction(values); setErrors(r.errors ?? {}); if (r.ok) toast.success(r.message); else toast.error(r.message); router.refresh(); }); }}
      className="max-w-3xl space-y-6 rounded-[var(--radius-card)] border border-border bg-surface p-6"
      noValidate
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {SEO_FIELDS.map((f) => (
          <div key={f.name} className={cn("space-y-1.5", f.span === 2 && "sm:col-span-2", f.type === "switch" && "flex items-center justify-between gap-4 space-y-0 rounded-xl border border-border px-3.5 py-2")}>
            <Label htmlFor={`f-${f.name}`}>{f.label}</Label>
            <FieldControl f={f} value={values[f.name]} values={values} set={(v) => setValues((p) => ({ ...p, [f.name]: v }))} />
            {f.hint && f.type !== "switch" && <FieldHint>{f.hint}</FieldHint>}
            <FieldError>{errors[f.name]?.[0]}</FieldError>
          </div>
        ))}
      </div>
      <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Save />} Save SEO settings</Button></div>
    </form>
  );
}
