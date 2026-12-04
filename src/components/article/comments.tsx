"use client";

import { useActionState, useState, useTransition } from "react";
import { Flag, MessageSquare, Reply } from "lucide-react";
import { toast } from "sonner";
import { reportCommentAction, submitCommentAction } from "@/app/actions/public";
import { initialFormState } from "@/lib/validation";
import type { PublicComment } from "@/lib/data/types";
import { BotFields, FormMessage, SubmitButton, fieldError } from "@/components/site/form-bits";
import { Input, Label, Textarea, FieldError } from "@/components/ui/input";
import { AuthorAvatar } from "@/components/site/article-cards";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

function CommentForm({ articleId, parentId, onDone }: { articleId: string; parentId?: string; onDone?: () => void }) {
  const [state, action] = useActionState(async (prev: typeof initialFormState, fd: FormData) => {
    const res = await submitCommentAction(prev, fd);
    if (res.ok) onDone?.();
    return res;
  }, initialFormState);

  if (state.ok) return <FormMessage state={state} />;

  return (
    <form action={action} className="relative space-y-4" noValidate>
      <BotFields />
      <input type="hidden" name="article_id" value={articleId} />
      {parentId && <input type="hidden" name="parent_id" value={parentId} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`c-name-${parentId ?? "root"}`}>Name</Label>
          <Input id={`c-name-${parentId ?? "root"}`} name="name" required autoComplete="name" maxLength={80} aria-invalid={!!fieldError(state, "name")} />
          <FieldError>{fieldError(state, "name")}</FieldError>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`c-email-${parentId ?? "root"}`}>Email <span className="font-normal text-subtle">(never published)</span></Label>
          <Input id={`c-email-${parentId ?? "root"}`} name="email" type="email" required autoComplete="email" aria-invalid={!!fieldError(state, "email")} />
          <FieldError>{fieldError(state, "email")}</FieldError>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`c-body-${parentId ?? "root"}`}>{parentId ? "Your reply" : "Your comment"}</Label>
        <Textarea id={`c-body-${parentId ?? "root"}`} name="content" required rows={parentId ? 3 : 5} maxLength={5000} aria-invalid={!!fieldError(state, "content")} />
        <FieldError>{fieldError(state, "content")}</FieldError>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">Comments are moderated. Be kind, stay on topic.</p>
        <SubmitButton>{parentId ? "Post reply" : "Post comment"}</SubmitButton>
      </div>
      {!state.ok && state.message && <FormMessage state={state} />}
    </form>
  );
}

function CommentItem({ c, replies, articleId, canReply }: { c: PublicComment; replies: PublicComment[]; articleId: string; canReply: boolean }) {
  const [replying, setReplying] = useState(false);
  const [pending, start] = useTransition();
  const [reported, setReported] = useState(false);
  return (
    <li className="py-6">
      <div className="flex gap-3.5">
        <AuthorAvatar name={c.author_name} size={38} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-ink">{c.author_name}</p>
            {c.is_staff_reply && <Badge tone="brand">Workmint team</Badge>}
            <time className="text-xs text-subtle" dateTime={c.created_at}>{formatDate(c.created_at)}</time>
          </div>
          <p className="mt-1.5 whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">{c.content}</p>
          <div className="mt-2 flex items-center gap-4 text-xs text-muted">
            {canReply && (
              <button type="button" onClick={() => setReplying((r) => !r)} className="inline-flex items-center gap-1 hover:text-ink">
                <Reply className="size-3.5" /> Reply
              </button>
            )}
            <button
              type="button"
              disabled={pending || reported}
              onClick={() =>
                start(async () => {
                  const r = await reportCommentAction(c.id);
                  setReported(r.ok);
                  if (r.ok) toast.success(r.message);
                  else toast.error(r.message);
                })
              }
              className="inline-flex items-center gap-1 hover:text-danger disabled:opacity-60"
            >
              <Flag className="size-3.5" /> {reported ? "Reported" : "Report"}
            </button>
          </div>
          {replying && (
            <div className="mt-4 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
              <CommentForm articleId={articleId} parentId={c.id} />
            </div>
          )}
          {replies.length > 0 && (
            <ul className="mt-2 border-l border-border pl-5">
              {replies.map((r) => (
                <CommentItem key={r.id} c={r} replies={[]} articleId={articleId} canReply={false} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </li>
  );
}

export function Comments({ articleId, comments, open }: { articleId: string; comments: PublicComment[]; open: boolean }) {
  const roots = comments.filter((c) => !c.parent_id);
  const childrenOf = (id: string) => comments.filter((c) => c.parent_id === id);
  return (
    <section id="comments" aria-labelledby="comments-h" className="chrome-hide scroll-mt-24">
      <h2 id="comments-h" className="display flex items-center gap-2.5 border-t border-ink/80 pt-4 text-[1.9rem] text-ink">
        <MessageSquare className="size-5 text-muted" /> {comments.length ? `${comments.length} ${comments.length === 1 ? "comment" : "comments"}` : "Comments"}
      </h2>
      {roots.length > 0 ? (
        <ul className="mt-2 divide-y divide-border">
          {roots.map((c) => (
            <CommentItem key={c.id} c={c} replies={childrenOf(c.id)} articleId={articleId} canReply={open} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">{open ? "No comments yet. Start the conversation." : "Comments are closed for this article."}</p>
      )}
      {open && (
        <div className="mt-8 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-5 sm:p-7">
          <h3 className="display mb-5 text-[1.5rem] text-ink">Leave a comment</h3>
          <CommentForm articleId={articleId} />
        </div>
      )}
    </section>
  );
}
