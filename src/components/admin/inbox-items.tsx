"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRightLeft, Check, Mail, Megaphone, Reply, ShieldAlert, Trash2, X } from "lucide-react";
import {
  convertInquiryAction, deleteCommentsAction, deleteInquiryAction, deleteMessageAction, moderateCommentsAction,
  replyToCommentAction, setMessageStatusAction, setSubscriberStatusAction, deleteSubscriberAction, updateInquiryAction,
} from "@/app/admin/_actions/inbox";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmButton } from "@/components/admin/row-actions";
import type { ActionResult } from "@/lib/admin/result";
import { LocalTime } from "@/components/ui/local-time";

function useRun() {
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = (fn: () => Promise<ActionResult<unknown>>, after?: (r: ActionResult<unknown>) => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
      after?.(r);
      router.refresh();
    });
  return { pending, run };
}

export interface Inquiry {
  id: string; company_name: string; contact_person: string; email: string; phone: string | null; website: string | null;
  industry: string | null; budget_range: string | null; campaign_type: string | null; message: string; status: string;
  admin_notes: string | null; advertiser_id: string | null; created_at: string;
}

export function InquiryCard({ i }: { i: Inquiry }) {
  const { pending, run } = useRun();
  const router = useRouter();
  const [notes, setNotes] = useState(i.admin_notes ?? "");
  return (
    <article className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-ink">{i.company_name}</h3>
          <p className="text-sm text-muted">{i.contact_person} · <a href={`mailto:${i.email}`} className="text-brand">{i.email}</a>{i.phone && ` · ${i.phone}`}</p>
          <p className="mt-1 text-xs text-subtle">Received <LocalTime value={i.created_at} /></p>
        </div>
        <Select aria-label="Inquiry status" value={i.status} disabled={pending} className="w-40" onChange={(e) => run(() => updateInquiryAction(i.id, { status: e.target.value }))}>
          {["new", "reviewing", "approved", "rejected", "converted"].map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {[["Website", i.website], ["Industry", i.industry], ["Budget", i.budget_range], ["Interested in", i.campaign_type]].map(([k, v]) => (
          <div key={k} className="flex gap-2"><dt className="text-muted">{k}:</dt><dd className="text-ink">{v ? (k === "Website" ? <a href={v} target="_blank" rel="noopener noreferrer" className="text-brand">{v}</a> : v) : "—"}</dd></div>
        ))}
      </dl>
      <p className="mt-4 whitespace-pre-line rounded-xl bg-surface-muted p-4 text-sm leading-relaxed text-ink-soft">{i.message}</p>
      <div className="mt-4">
        <Textarea aria-label="Internal notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Internal notes (not visible to the advertiser)" />
        {notes !== (i.admin_notes ?? "") && <Button size="sm" variant="secondary" className="mt-2" disabled={pending} onClick={() => run(() => updateInquiryAction(i.id, { admin_notes: notes }))}>Save notes</Button>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={`mailto:${i.email}?subject=${encodeURIComponent(`Partnering with Workmint — ${i.company_name}`)}`} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-[13px] hover:bg-surface-muted"><Mail className="size-4" /> Contact</a>
        {i.status !== "approved" && i.status !== "converted" && <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => updateInquiryAction(i.id, { status: "approved" }))}><Check /> Approve</Button>}
        {i.status !== "rejected" && i.status !== "converted" && <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => updateInquiryAction(i.id, { status: "rejected" }))}><X /> Reject</Button>}
        {i.advertiser_id ? (
          <>
            <Link href={`/admin/advertisers/${i.advertiser_id}`} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-[13px] hover:bg-surface-muted">View advertiser</Link>
            <Link href={`/admin/ads/campaigns?new=1&advertiser=${i.advertiser_id}`} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-strong px-3 text-[13px] text-brand-contrast dark:text-brand-contrast"><Megaphone className="size-4" /> Create campaign</Link>
          </>
        ) : (
          <Button size="sm" disabled={pending} onClick={() => run(() => convertInquiryAction(i.id), (r) => { const d = (r as ActionResult<{ advertiserId: string }>).data; if (r.ok && d) router.push(`/admin/advertisers/${d.advertiserId}`); })}><ArrowRightLeft /> Convert to advertiser</Button>
        )}
        <span className="flex-1" />
        <ConfirmButton title="Delete this inquiry?" action={() => deleteInquiryAction(i.id)} />
      </div>
    </article>
  );
}

export interface Message { id: string; kind: string; name: string; email: string; subject: string; message: string; status: string; created_at: string }

export function MessageCard({ m }: { m: Message }) {
  const { pending, run } = useRun();
  const [open, setOpen] = useState(m.status === "new");
  return (
    <article className="rounded-[var(--radius-card)] border border-border bg-surface">
      <button type="button" onClick={() => { setOpen((o) => !o); if (m.status === "new") run(() => setMessageStatusAction(m.id, "read")); }} className="flex w-full items-start gap-3 p-4 text-left">
        {m.status === "new" && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{m.subject}</p>
          <p className="text-xs text-muted">{m.name} &lt;{m.email}&gt; · <LocalTime value={m.created_at} /></p>
        </div>
        <Badge tone={m.kind === "pitch" ? "brand" : "neutral"}>{m.kind}</Badge>
        <Badge tone="outline">{m.status}</Badge>
      </button>
      {open && (
        <div className="border-t border-border p-4">
          <p className="whitespace-pre-line text-sm leading-relaxed text-ink-soft">{m.message}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`} onClick={() => run(() => setMessageStatusAction(m.id, "replied"))} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-strong px-3 text-[13px] text-brand-contrast dark:text-brand-contrast"><Reply className="size-4" /> Reply by email</a>
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => setMessageStatusAction(m.id, "archived"))}>Archive</Button>
            <span className="flex-1" />
            <ConfirmButton title="Delete this message?" action={() => deleteMessageAction(m.id)} />
          </div>
        </div>
      )}
    </article>
  );
}

export interface AdminComment {
  id: string; author_name: string; author_email: string; content: string; status: string; report_count: number;
  is_staff_reply: boolean; created_at: string; article: { title: string; slug: string } | null; parent_id: string | null;
}

export function CommentsModeration({ comments }: { comments: AdminComment[] }) {
  const { pending, run } = useRun();
  const [selected, setSelected] = useState<string[]>([]);
  const [replying, setReplying] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const bulk = (status: "approved" | "rejected" | "spam") => run(() => moderateCommentsAction(selected, status), () => setSelected([]));
  const tone = (s: string) => (s === "approved" ? "success" : s === "pending" ? "warning" : s === "spam" ? "danger" : "neutral") as "success" | "warning" | "danger" | "neutral";

  if (!comments.length) return <div className="rounded-[var(--radius-card)] border border-dashed border-border px-6 py-14 text-center text-sm text-muted">No comments here.</div>;
  return (
    <div>
      <div className="sticky top-16 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-bg-elevated/95 p-2 backdrop-blur">
        <label className="flex items-center gap-2 px-2 text-sm text-muted">
          <input type="checkbox" className="size-4 accent-[var(--brand)]" checked={selected.length === comments.length} onChange={(e) => setSelected(e.target.checked ? comments.map((c) => c.id) : [])} aria-label="Select all" />
          {selected.length ? `${selected.length} selected` : "Select all"}
        </label>
        <span className="flex-1" />
        <Button size="sm" variant="secondary" disabled={!selected.length || pending} onClick={() => bulk("approved")}><Check /> Approve</Button>
        <Button size="sm" variant="secondary" disabled={!selected.length || pending} onClick={() => bulk("rejected")}><X /> Reject</Button>
        <Button size="sm" variant="secondary" disabled={!selected.length || pending} onClick={() => bulk("spam")}><ShieldAlert /> Spam</Button>
        <Button size="sm" variant="danger-ghost" disabled={!selected.length || pending} onClick={() => confirm(`Delete ${selected.length} comment(s) permanently?`) && run(() => deleteCommentsAction(selected), () => setSelected([]))}><Trash2 /> Delete</Button>
      </div>
      <ul className="space-y-3">
        {comments.map((c) => (
          <li key={c.id} className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
            <div className="flex items-start gap-3">
              <input type="checkbox" className="mt-1 size-4 accent-[var(--brand)]" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} aria-label={`Select comment by ${c.author_name}`} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold text-ink">{c.author_name}</span>
                  <span className="text-xs text-muted">{c.author_email}</span>
                  <Badge tone={tone(c.status)}>{c.status}</Badge>
                  {c.is_staff_reply && <Badge tone="brand">staff</Badge>}
                  {c.parent_id && <Badge tone="outline">reply</Badge>}
                  {c.report_count > 0 && <Badge tone="danger">{c.report_count} report{c.report_count > 1 ? "s" : ""}</Badge>}
                </div>
                <p className="mt-1 text-xs text-muted">on {c.article ? <Link href={`/articles/${c.article.slug}#comments`} target="_blank" className="text-brand">{c.article.title}</Link> : "deleted article"} · <LocalTime value={c.created_at} /></p>
                <p className="mt-2 whitespace-pre-line text-sm text-ink-soft">{c.content}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {c.status !== "approved" && <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => moderateCommentsAction([c.id], "approved"))}><Check /> Approve</Button>}
                  {c.status !== "rejected" && <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => moderateCommentsAction([c.id], "rejected"))}><X /> Reject</Button>}
                  {c.status !== "spam" && <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => moderateCommentsAction([c.id], "spam"))}><ShieldAlert /> Spam</Button>}
                  <Button size="sm" variant="ghost" onClick={() => { setReplying(replying === c.id ? null : c.id); setReply(""); }}><Reply /> Reply</Button>
                  <ConfirmButton title="Delete this comment?" action={() => deleteCommentsAction([c.id])} />
                </div>
                {replying === c.id && (
                  <div className="mt-3 space-y-2">
                    <Textarea rows={3} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Your public reply (posted as Workmint team)" aria-label="Reply" />
                    <Button size="sm" disabled={pending || reply.trim().length < 2} onClick={() => run(() => replyToCommentAction(c.id, reply), (r) => r.ok && setReplying(null))}>Publish reply</Button>
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SubscriberActions({ id, status, email }: { id: string; status: string; email: string }) {
  const { pending, run } = useRun();
  return (
    <div className="flex items-center justify-end gap-1">
      <Select aria-label={`Status for ${email}`} value={status} disabled={pending} className="h-8 w-36 py-0 text-xs" onChange={(e) => run(() => setSubscriberStatusAction(id, e.target.value))}>
        {["active", "pending", "unsubscribed", "bounced"].map((s) => <option key={s} value={s}>{s}</option>)}
      </Select>
      <ConfirmButton title={`Permanently delete ${email}?`} description="Use this for erasure requests. To stop emails while keeping a record, set the status to unsubscribed instead." action={() => deleteSubscriberAction(id)} />
    </div>
  );
}
