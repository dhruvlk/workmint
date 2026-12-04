"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarClock, Copy, FlaskConical, Loader2, Save, Send } from "lucide-react";
import {
  deleteCampaignAction, duplicateCampaignAction, saveCampaignAction, scheduleCampaignAction, sendCampaignNowAction, sendTestAction,
} from "@/app/admin/_actions/newsletter";
import { RichEditor } from "@/components/admin/rich-editor";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/admin/row-actions";
import { toDateTimeLocal } from "@/lib/utils";

interface Campaign { id: string; subject: string; preheader: string | null; content_html: string; sponsor_ad_id: string | null; status: string; scheduled_at: string | null }

export function CampaignEditor({ campaign, sponsorOptions }: { campaign: Campaign | null; sponsorOptions: { value: string; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [v, setV] = useState({ subject: campaign?.subject ?? "", preheader: campaign?.preheader ?? "", content_html: campaign?.content_html ?? "", sponsor_ad_id: campaign?.sponsor_ad_id ?? "" });
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [when, setWhen] = useState(toDateTimeLocal(campaign?.scheduled_at));
  const locked = campaign && ["sending", "sent"].includes(campaign.status);

  const save = (then?: (id: string) => Promise<void>) =>
    start(async () => {
      const r = await saveCampaignAction(campaign?.id ?? null, v);
      if (!r.ok) { setErrors(r.errors ?? {}); toast.error(r.message); return; }
      setErrors({});
      if (then) await then(r.data!.id);
      else toast.success(r.message);
      if (!campaign) router.replace(`/admin/newsletter/${r.data!.id}`);
      router.refresh();
    });

  const run = async (p: Promise<{ ok: boolean; message: string }>) => {
    const r = await p;
    if (r.ok) toast.success(r.message);
    else toast.error(r.message);
  };

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="nl-subject">Subject line</Label>
          <Input id="nl-subject" value={v.subject} disabled={!!locked} onChange={(e) => setV({ ...v, subject: e.target.value })} maxLength={200} aria-invalid={!!errors.subject} />
          <FieldError>{errors.subject?.[0]}</FieldError>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="nl-pre">Preview text</Label>
          <Input id="nl-pre" value={v.preheader} disabled={!!locked} onChange={(e) => setV({ ...v, preheader: e.target.value })} maxLength={200} placeholder="Shown after the subject in most inboxes" />
        </div>
        {locked ? (
          <div className="article-body rounded-[var(--radius-card)] border border-border bg-surface p-8" dangerouslySetInnerHTML={{ __html: campaign!.content_html }} />
        ) : (
          <RichEditor value={v.content_html} onChange={(c) => setV((p) => ({ ...p, content_html: c.html }))} placeholder="Write your newsletter…" />
        )}
      </div>
      <aside className="space-y-4">
        <div className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
          <div className="flex items-center justify-between"><p className="text-sm font-semibold text-ink">Status</p><Badge tone="brand">{campaign?.status ?? "new"}</Badge></div>
          {!locked && (
            <div className="mt-4 space-y-2">
              <Button className="w-full" variant="secondary" disabled={pending} onClick={() => save()}>{pending ? <Loader2 className="animate-spin" /> : <Save />} Save draft</Button>
              {campaign && <Button className="w-full" variant="secondary" disabled={pending} onClick={() => save(async (id) => run(sendTestAction(id)))}><FlaskConical /> Send test to me</Button>}
            </div>
          )}
        </div>
        {!locked && (
          <div className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <Label htmlFor="nl-sponsor">Newsletter sponsor (optional)</Label>
            <Select id="nl-sponsor" className="mt-1.5" value={v.sponsor_ad_id} onChange={(e) => setV({ ...v, sponsor_ad_id: e.target.value })}>
              <option value="">No sponsor</option>
              {sponsorOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
            <p className="mt-1.5 text-xs text-muted">Creatives assigned to the “Newsletter sponsorship” placement. Rendered with a clear “Sponsored” label.</p>
          </div>
        )}
        {campaign && !locked && (
          <div className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <Label htmlFor="nl-when">Schedule</Label>
            <Input id="nl-when" type="datetime-local" className="mt-1.5" value={when} onChange={(e) => setWhen(e.target.value)} />
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="secondary" disabled={pending || !when} onClick={() => save(async (id) => run(scheduleCampaignAction(id, new Date(when).toISOString())))}><CalendarClock /> Schedule</Button>
              {campaign.status === "scheduled" && <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => { await run(scheduleCampaignAction(campaign.id, null)); router.refresh(); })}>Unschedule</Button>}
            </div>
            <div className="mt-5 border-t border-border pt-4">
              <ConfirmButton
                variant="primary"
                size="md"
                label="Send now"
                confirmLabel="Send now"
                title="Send this campaign to all active subscribers now?"
                description="Emails go out immediately and can’t be recalled."
                action={async () => {
                  const s = await saveCampaignAction(campaign.id, v);
                  if (!s.ok) return s;
                  return sendCampaignNowAction(campaign.id);
                }}
              >
                <Send /> Send now
              </ConfirmButton>
            </div>
          </div>
        )}
        {campaign && (
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" disabled={pending} onClick={() => start(async () => { const r = await duplicateCampaignAction(campaign.id); if (r.ok && r.data) router.push(`/admin/newsletter/${r.data.id}`); else toast.error(r.message); })}><Copy /> Duplicate</Button>
            <span className="flex-1" />
            <ConfirmButton title="Delete this campaign?" action={async () => { const r = await deleteCampaignAction(campaign.id); if (r.ok) router.push("/admin/newsletter"); return r; }} />
          </div>
        )}
      </aside>
    </div>
  );
}
