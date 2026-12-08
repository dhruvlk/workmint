"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle, Archive, ArrowLeft, CalendarClock, CheckCircle2, ChevronDown, Circle, Copy, Eye, History, Loader2, RotateCcw, Save, Send, Undo2,
} from "lucide-react";
import {
  deleteArticleAction, duplicateArticleAction, getRevisionAction, saveArticleAction, setArticleStatusAction, type ArticlePayload,
} from "@/app/admin/_actions/articles";
import { RichEditor } from "@/components/admin/rich-editor";
import { ImageField } from "@/components/admin/media-picker";
import { ConfirmButton } from "@/components/admin/row-actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FieldError, FieldHint, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn, formatDateTime, slugify, toDateTimeLocal } from "@/lib/utils";
import { LocalTime } from "@/components/ui/local-time";

const FIELD_NAMES: Record<string, string> = {
  title: "Title", subtitle: "Subtitle", slug: "URL slug", excerpt: "Excerpt", content_html: "Article body",
  cover_image_url: "Cover image", cover_image_alt: "Cover alt text", cover_image_caption: "Cover caption",
  author_id: "Author", category_id: "Category", tag_ids: "Tags", new_tags: "Tags", seo_title: "SEO title",
  meta_description: "Meta description", focus_keyword: "Focus keyword", secondary_keywords: "Secondary keywords",
  canonical_url: "Canonical URL (SEO tab)", og_title: "Social title (SEO tab)", og_description: "Social description (SEO tab)",
  og_image_url: "Social image (SEO tab)", twitter_image_url: "X / Twitter image (SEO tab)", schema_type: "Schema type (SEO tab)",
};

export interface EditorArticle extends Omit<ArticlePayload, "new_tags" | "slug" | "content_html"> {
  slug: string;
  content_html: string;
  id: string | null;
  status: "draft" | "scheduled" | "published" | "archived";
  published_at: string | null;
  updated_at: string | null;
}
type Opt = { value: string; label: string };
interface Revision { id: string; kind: string; title: string; created_at: string; author: string | null }

const DRAFT_KEY = (id: string | null) => `wm-article-draft-${id ?? "new"}`;

// --- SEO analysis ---------------------------------------------------------------
function seoChecks(a: EditorArticle, text: string, words: number, siteUrl: string) {
  const kw = (a.focus_keyword ?? "").toLowerCase().trim();
  const title = (a.seo_title || a.title || "").toLowerCase();
  const desc = (a.meta_description || a.excerpt || "").toLowerCase();
  const firstPara = text.slice(0, 600).toLowerCase();
  const html = a.content_html ?? "";
  const imgs = html.match(/<img[^>]*>/g) ?? [];
  const missingAlt = imgs.filter((i) => !/alt="[^"]+"/.test(i)).length;
  const titleLen = (a.seo_title || a.title || "").length;
  const descLen = (a.meta_description || a.excerpt || "").length;
  const internal = (html.match(new RegExp(`href="(/|${siteUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "g")) ?? []).length;
  return [
    { ok: !!kw, label: "Focus keyword set" },
    { ok: !!kw && title.includes(kw), label: "Focus keyword appears in the SEO title" },
    { ok: !!kw && desc.includes(kw), label: "Focus keyword appears in the meta description" },
    { ok: !!kw && firstPara.includes(kw), label: "Focus keyword appears in the introduction" },
    { ok: !!kw && (a.slug ?? "").includes(slugify(kw)), label: "Focus keyword appears in the URL slug" },
    { ok: titleLen >= 30 && titleLen <= 60, label: `SEO title length 30–60 characters (now ${titleLen})` },
    { ok: descLen >= 120 && descLen <= 160, label: `Meta description 120–160 characters (now ${descLen})` },
    { ok: words >= 600, label: `Content length ≥ 600 words (now ${words})` },
    { ok: /<h2/.test(html), label: "Uses H2 subheadings" },
    { ok: missingAlt === 0, label: missingAlt ? `${missingAlt} image(s) missing alt text` : "All images have alt text" },
    { ok: !!a.cover_image_url && !!a.cover_image_alt, label: "Cover image with alt text" },
    { ok: internal > 0, label: "Links to other Workmint pages" },
  ];
}

export function ArticleEditor({
  initial, categories, authors, tags, revisions, canPublish, canDelete, canEditFlags, siteUrl,
}: {
  initial: EditorArticle; categories: Opt[]; authors: Opt[]; tags: Opt[]; revisions: Revision[];
  canPublish: boolean; canDelete: boolean; canEditFlags: boolean; siteUrl: string;
}) {
  const router = useRouter();
  const [a, setA] = useState<EditorArticle>(initial);
  const [newTags, setNewTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [lastSaved, setLastSaved] = useState<string | null>(initial.updated_at);
  const [stats, setStats] = useState(() => {
    const text = (initial.content_html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return { words: text ? text.split(" ").length : 0, text };
  });
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [pending, start] = useTransition();
  const [recovery, setRecovery] = useState<{ savedAt: number; data: EditorArticle } | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleAt, setScheduleAt] = useState(toDateTimeLocal(initial.status === "scheduled" ? initial.published_at : null));
  const idRef = useRef(initial.id);
  const savingRef = useRef(false);

  // --- draft recovery (local backup newer than the server copy) ---------------
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY(initial.id));
      if (!raw) return;
      const backup = JSON.parse(raw) as { savedAt: number; data: EditorArticle };
      const serverTime = initial.updated_at ? new Date(initial.updated_at).getTime() : 0;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- offer recovery once after mount
      if (backup.savedAt > serverTime + 2000) setRecovery(backup);
      else localStorage.removeItem(DRAFT_KEY(initial.id));
    } catch {}
  }, [initial.id, initial.updated_at]);

  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY(idRef.current), JSON.stringify({ savedAt: Date.now(), data: a }));
      } catch {}
    }, 600);
    return () => clearTimeout(t);
  }, [a, dirty]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = useCallback(<K extends keyof EditorArticle>(key: K, value: EditorArticle[K]) => {
    setA((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "title" && !slugTouched) next.slug = slugify(String(value));
      return next;
    });
    setDirty(true);
    setSaveState("idle");
  }, [slugTouched]);

  const payload = useCallback((): ArticlePayload => {
    const { id: _id, status: _s, published_at: _p, updated_at: _u, ...rest } = a;
    void [_id, _s, _p, _u];
    return { ...rest, new_tags: newTags };
  }, [a, newTags]);

  const save = useCallback(async (autosave = false) => {
    if (savingRef.current) return null;
    savingRef.current = true;
    setSaveState("saving");
    const r = await saveArticleAction(idRef.current, payload(), { autosave });
    savingRef.current = false;
    if (!r.ok) {
      setSaveState("error");
      if (!autosave) {
        setErrors(r.errors ?? {});
        toast.error(r.message);
      }
      return null;
    }
    setErrors({});
    setSaveState("saved");
    setDirty(false);
    setLastSaved(r.data!.updated_at);
    try {
      localStorage.removeItem(DRAFT_KEY(idRef.current));
      localStorage.removeItem(DRAFT_KEY(null));
    } catch {}
    if (!idRef.current) {
      idRef.current = r.data!.id;
      setA((p) => ({ ...p, id: r.data!.id, slug: r.data!.slug }));
      router.replace(`/admin/articles/${r.data!.id}`);
    }
    if (!autosave) {
      toast.success(r.message);
      setNewTags([]);
      router.refresh();
    }
    return r.data!;
  }, [payload, router]);

  // --- autosave every 20s while there are unsaved changes ---------------------
  useEffect(() => {
    if (!dirty || (a.title ?? "").trim().length < 3) return;
    const t = setTimeout(() => void save(true), 20_000);
    return () => clearTimeout(t);
  }, [dirty, a, save]);

  const transition = (op: "publish" | "unpublish" | "schedule" | "archive", when?: string) =>
    start(async () => {
      const saved = dirty || !idRef.current ? await save(false) : { id: idRef.current };
      if (!saved) return;
      const r = await setArticleStatusAction(saved.id, op, when);
      if (r.ok) {
        toast.success(r.message);
        setA((p) => ({ ...p, status: op === "publish" ? "published" : op === "schedule" ? "scheduled" : op === "archive" ? "archived" : "draft" }));
        setScheduleOpen(false);
        router.refresh();
      } else toast.error(r.message);
    });

  const restoreRevision = (id: string) =>
    start(async () => {
      const r = await getRevisionAction(id);
      if (!r.ok || !r.data) return void toast.error(r.message);
      setA((p) => ({ ...p, title: r.data!.title, content_html: r.data!.content_html, content_json: r.data!.content_json }));
      setEditorKey((k) => k + 1);
      setDirty(true);
      toast.success("Revision loaded into the editor — save to keep it.");
    });

  const checks = useMemo(() => seoChecks(a, stats.text, stats.words, siteUrl), [a, stats, siteUrl]);
  const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  const err = (k: string) => errors[k]?.[0];
  const statusTone = { draft: "neutral", scheduled: "brand", published: "success", archived: "warning" } as const;
  const seoTitle = a.seo_title || a.title || "Untitled article";
  const seoDesc = a.meta_description || a.excerpt || "Add a meta description to control how this page appears in search results.";
  const url = `${siteUrl.replace(/^https?:\/\//, "")}/articles/${a.slug || "your-slug"}`;

  return (
    <div className="-mx-4 -mt-6 sm:-mx-6 lg:-mx-10">
      {/* Top bar */}
      <div className="sticky top-16 z-20 flex flex-wrap items-center gap-2 border-b border-border bg-bg-elevated/95 px-4 py-2.5 backdrop-blur sm:px-6 lg:px-10">
        <Link href="/admin/articles" className="inline-flex items-center gap-1 rounded-md px-2 py-1 pl-12 text-[13px] text-muted hover:text-ink lg:pl-2"><ArrowLeft className="size-4" /> Articles</Link>
        <Badge tone={statusTone[a.status]}>{a.status}</Badge>
        {a.status === "scheduled" && a.published_at && <span className="text-xs text-muted">for <LocalTime value={a.published_at} /></span>}
        <span className="text-xs text-subtle" aria-live="polite">
          {saveState === "saving" ? "Saving…" : saveState === "error" ? "Save failed" : dirty ? "Unsaved changes" : lastSaved ? <>Saved <LocalTime value={lastSaved} /></> : ""}
        </span>
        <span className="flex-1" />
        {a.id && (
          <a href={`/preview/${a.id}`} target="_blank" rel="noopener" className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink"><Eye className="size-4" /> Preview</a>
        )}
        <Button size="sm" variant="secondary" disabled={pending || saveState === "saving"} onClick={() => void save(false)}>
          {saveState === "saving" ? <Loader2 className="animate-spin" /> : <Save />} {a.status === "draft" ? "Save draft" : "Save changes"}
        </Button>
        {canPublish ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Send />} {a.status === "published" ? "Published" : "Publish"} <ChevronDown /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {a.status !== "published" && <DropdownMenuItem onSelect={() => transition("publish")}><Send /> Publish now</DropdownMenuItem>}
              <DropdownMenuItem onSelect={() => setScheduleOpen(true)}><CalendarClock /> {a.status === "scheduled" ? "Reschedule" : "Schedule…"}</DropdownMenuItem>
              {(a.status === "published" || a.status === "scheduled") && <DropdownMenuItem onSelect={() => transition("unpublish")}><Undo2 /> Unpublish (back to draft)</DropdownMenuItem>}
              {a.status !== "archived" && a.id && <><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => transition("archive")}><Archive /> Archive</DropdownMenuItem></>}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="text-xs text-muted">An editor will review and publish.</span>
        )}
      </div>

      {recovery && (
        <div className="mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-[color-mix(in_oklab,var(--warning)_40%,var(--border))] bg-warning-soft px-4 py-3 text-sm sm:mx-6 lg:mx-10">
          <AlertCircle className="size-4 text-warning" />
          <span className="flex-1 text-ink">Unsaved changes from {formatDateTime(new Date(recovery.savedAt))} were found on this device.</span>
          <Button size="sm" onClick={() => { setA(recovery.data); setEditorKey((k) => k + 1); setDirty(true); setRecovery(null); }}>Restore</Button>
          <Button size="sm" variant="ghost" onClick={() => { localStorage.removeItem(DRAFT_KEY(initial.id)); setRecovery(null); }}>Discard</Button>
        </div>
      )}

      <div className="grid gap-8 px-4 pt-8 sm:px-6 lg:px-10 xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-10">
        {/* Writing surface — a calm, centred page */}
        <div className="mx-auto w-full min-w-0 max-w-[800px] space-y-5">
          <div>
            <label htmlFor="a-title" className="sr-only">Title</label>
            <Textarea
              id="a-title"
              value={a.title}
              onChange={(e) => update("title", e.target.value.replace(/\n/g, " "))}
              placeholder="Article title"
              rows={1}
              className="min-h-0 resize-none rounded-none border-0 bg-transparent px-0 font-display text-[2.4rem] leading-[1.08] shadow-none placeholder:text-border-strong focus:ring-0 sm:text-[2.9rem]"
              aria-invalid={!!err("title")}
            />
            <FieldError>{err("title")}</FieldError>
            <label htmlFor="a-subtitle" className="sr-only">Subtitle</label>
            <Textarea id="a-subtitle" value={a.subtitle ?? ""} onChange={(e) => update("subtitle", e.target.value)} placeholder="Add a subtitle (optional)" rows={1} className="min-h-0 resize-none rounded-none border-0 bg-transparent px-0 font-serif text-[1.25rem] italic text-muted shadow-none placeholder:text-border-strong focus:ring-0" />
          </div>
          <RichEditor
            key={editorKey}
            value={a.content_html}
            onChange={(c) => {
              setA((p) => ({ ...p, content_html: c.html, content_json: c.json }));
              setStats({ words: c.words, text: c.text });
              setDirty(true);
              setSaveState("idle");
            }}
            placeholder="Tell the story…"
          />
        </div>

        {/* Sidebar */}
        <aside className="xl:sticky xl:top-36 xl:max-h-[calc(100dvh-10rem)] xl:overflow-y-auto">
          {Object.keys(errors).length > 0 && (
            <div role="alert" className="mb-4 rounded-[var(--radius-card)] border border-danger/40 bg-danger-soft p-4 text-sm text-danger">
              <p className="font-semibold">This article can’t be saved yet:</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                {Object.entries(errors).map(([k, v]) => (
                  <li key={k}><span className="font-medium">{FIELD_NAMES[k] ?? k}</span> — {v?.[0]}</li>
                ))}
              </ul>
            </div>
          )}
          <Tabs defaultValue="settings">
            <TabsList className="w-full">
              <TabsTrigger value="settings" className="flex-1">Settings</TabsTrigger>
              <TabsTrigger value="seo" className="flex-1">SEO <span className={cn("ml-1 rounded-full px-1.5 text-[10px]", score >= 75 ? "bg-brand-soft text-brand" : score >= 50 ? "bg-warning-soft text-warning" : "bg-danger-soft text-danger")}>{score}</span></TabsTrigger>
              <TabsTrigger value="history" className="flex-1"><History className="size-3.5" /></TabsTrigger>
            </TabsList>

            <TabsContent value="settings" className="space-y-5 pb-10">
              <div className="space-y-1.5">
                <Label htmlFor="a-slug">URL slug</Label>
                <Input id="a-slug" value={a.slug} onChange={(e) => { setSlugTouched(true); update("slug", e.target.value.toLowerCase()); }} className="font-mono text-[13px]" aria-invalid={!!err("slug")} />
                <FieldHint>/articles/{a.slug || "…"}</FieldHint>
                <FieldError>{err("slug")}</FieldError>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="a-excerpt">Excerpt</Label>
                <Textarea id="a-excerpt" rows={3} value={a.excerpt ?? ""} onChange={(e) => update("excerpt", e.target.value)} maxLength={400} placeholder="One or two sentences shown on cards and in search results" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="a-cat">Category</Label>
                  <Select id="a-cat" value={a.category_id ?? ""} onChange={(e) => update("category_id", e.target.value || null)}>
                    <option value="">None</option>
                    {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="a-author">Author</Label>
                  <Select id="a-author" value={a.author_id ?? ""} onChange={(e) => update("author_id", e.target.value || null)} disabled={!canEditFlags}>
                    <option value="">Workmint Editorial</option>
                    {authors.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="a-tags">Tags</Label>
                <div className="flex flex-wrap gap-1.5">
                  {(a.tag_ids ?? []).map((t) => (
                    <button key={t} type="button" onClick={() => update("tag_ids", (a.tag_ids ?? []).filter((x) => x !== t))} className="rounded-full bg-surface-muted px-2.5 py-1 text-xs text-ink hover:line-through">#{tags.find((x) => x.value === t)?.label ?? "tag"}</button>
                  ))}
                  {newTags.map((t) => (
                    <button key={t} type="button" onClick={() => { setNewTags(newTags.filter((x) => x !== t)); setDirty(true); }} className="rounded-full bg-brand-soft px-2.5 py-1 text-xs text-brand hover:line-through">#{t} (new)</button>
                  ))}
                </div>
                <Input
                  id="a-tags"
                  list="tag-options"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== ",") return;
                    e.preventDefault();
                    const v = tagDraft.trim();
                    if (!v) return;
                    const match = tags.find((t) => t.label.toLowerCase() === v.toLowerCase());
                    if (match) { if (!(a.tag_ids ?? []).includes(match.value)) update("tag_ids", [...(a.tag_ids ?? []), match.value]); }
                    else if (!newTags.includes(v)) { setNewTags([...newTags, v]); setDirty(true); }
                    setTagDraft("");
                  }}
                  placeholder="Type a tag and press Enter"
                />
                <datalist id="tag-options">{tags.map((t) => <option key={t.value} value={t.label} />)}</datalist>
              </div>
              <div className="space-y-1.5">
                <Label>Cover image</Label>
                <ImageField value={a.cover_image_url ?? null} onChange={(url, item) => { update("cover_image_url", url); if (item?.alt_text && !a.cover_image_alt) update("cover_image_alt", item.alt_text); }} folder="covers" />
                <Input value={a.cover_image_alt ?? ""} onChange={(e) => update("cover_image_alt", e.target.value)} placeholder="Alt text (describe the image)" aria-label="Cover image alt text" />
                <Input value={a.cover_image_caption ?? ""} onChange={(e) => update("cover_image_caption", e.target.value)} placeholder="Caption / credit (optional)" aria-label="Cover image caption" />
              </div>
              <div className="space-y-2 rounded-xl border border-border p-3">
                {([
                  ["is_featured", "Featured story", canEditFlags],
                  ["is_editors_pick", "Editor’s pick", canEditFlags],
                  ["is_trending", "Pin to trending", canEditFlags],
                  ["allow_comments", "Allow comments", true],
                  ["show_toc", "Show table of contents", true],
                ] as const).map(([k, label, enabled]) => (
                  <label key={k} className="flex items-center justify-between gap-3 py-1 text-sm text-ink">
                    {label}
                    <Switch checked={Boolean(a[k])} disabled={!enabled} onCheckedChange={(v) => update(k, v)} />
                  </label>
                ))}
              </div>
              {a.id && (
                <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => { const r = await duplicateArticleAction(a.id!); if (r.ok && r.data) router.push(`/admin/articles/${r.data.id}`); else toast.error(r.message); })}><Copy /> Duplicate</Button>
                  {(canDelete || a.status === "draft") && (
                    <ConfirmButton size="sm" variant="danger-ghost" label="Delete article" title="Delete this article permanently?" action={async () => { const r = await deleteArticleAction(a.id!); if (r.ok) { localStorage.removeItem(DRAFT_KEY(a.id)); router.push("/admin/articles"); } return r; }}>Delete</ConfirmButton>
                  )}
                </div>
              )}
            </TabsContent>

            <TabsContent value="seo" className="space-y-5 pb-10">
              <div className="rounded-lg border border-border bg-surface p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">Google preview</p>
                <p className="mt-2 truncate text-xs text-muted">{url}</p>
                <p className="mt-0.5 line-clamp-1 text-[17px] font-medium text-ink underline decoration-wm-aqua decoration-2 underline-offset-4">{seoTitle}</p>
                <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{seoDesc}</p>
              </div>
              <div className="overflow-hidden rounded-lg border border-border bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.og_image_url || (a.id && a.slug ? `/og/article/${a.slug}` : a.cover_image_url || "/og/workmint-og-image.png")} alt="" className="aspect-[1200/630] w-full bg-surface-muted object-cover" />
                <div className="p-3">
                  <p className="text-[11px] uppercase text-subtle">{siteUrl.replace(/^https?:\/\//, "")}</p>
                  <p className="line-clamp-1 text-sm font-semibold text-ink">{a.og_title || seoTitle}</p>
                  <p className="line-clamp-2 text-xs text-muted">{a.og_description || seoDesc}</p>
                </div>
              </div>
              {([
                ["seo_title", "SEO title", 60, "input"],
                ["meta_description", "Meta description", 160, "textarea"],
              ] as const).map(([k, label, max, kind]) => (
                <div key={k} className="space-y-1.5">
                  <div className="flex justify-between"><Label htmlFor={`a-${k}`}>{label}</Label><span className={cn("text-[11px] tabular-nums", (a[k] ?? "").length > max ? "text-danger" : "text-subtle")}>{(a[k] ?? "").length}/{max}</span></div>
                  {kind === "input" ? <Input id={`a-${k}`} value={a[k] ?? ""} onChange={(e) => update(k, e.target.value)} /> : <Textarea id={`a-${k}`} rows={3} value={a[k] ?? ""} onChange={(e) => update(k, e.target.value)} />}
                </div>
              ))}
              <div className="space-y-1.5"><Label htmlFor="a-kw">Focus keyword</Label><Input id="a-kw" value={a.focus_keyword ?? ""} onChange={(e) => update("focus_keyword", e.target.value)} /></div>
              <div className="space-y-1.5">
                <Label htmlFor="a-kw2">Secondary keywords</Label>
                <Input id="a-kw2" value={(a.secondary_keywords ?? []).join(", ")} onChange={(e) => update("secondary_keywords", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} placeholder="comma, separated" />
              </div>
              <div className="space-y-1.5"><Label htmlFor="a-canon">Canonical URL</Label><Input id="a-canon" value={a.canonical_url ?? ""} onChange={(e) => update("canonical_url", e.target.value)} placeholder="Only if this was first published elsewhere" aria-invalid={!!err("canonical_url")} /><FieldError>{err("canonical_url")}</FieldError></div>
              <div className="space-y-2 rounded-xl border border-border p-3">
                <label className="flex items-center justify-between text-sm">Allow indexing<Switch checked={a.robots_index ?? true} onCheckedChange={(v) => update("robots_index", v)} /></label>
                <label className="flex items-center justify-between text-sm">Follow links<Switch checked={a.robots_follow ?? true} onCheckedChange={(v) => update("robots_follow", v)} /></label>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="a-schema">Schema type</Label>
                <Select id="a-schema" value={a.schema_type ?? "BlogPosting"} onChange={(e) => update("schema_type", e.target.value as EditorArticle["schema_type"])}>
                  {["BlogPosting", "Article", "NewsArticle", "TechArticle", "Review", "HowTo"].map((s) => <option key={s}>{s}</option>)}
                </Select>
              </div>
              <details className="rounded-xl border border-border p-3">
                <summary className="cursor-pointer text-sm font-medium text-ink">Social sharing overrides</summary>
                <div className="mt-3 space-y-3">
                  <Input value={a.og_title ?? ""} onChange={(e) => update("og_title", e.target.value)} placeholder="Open Graph title" aria-label="Open Graph title" />
                  <Textarea rows={2} value={a.og_description ?? ""} onChange={(e) => update("og_description", e.target.value)} placeholder="Open Graph description" aria-label="Open Graph description" />
                  <Label>OG image (1200×630) — defaults to the generated branded image</Label>
                  <ImageField value={a.og_image_url ?? null} onChange={(u) => update("og_image_url", u)} folder="social" />
                  <Label>X / Twitter image</Label>
                  <ImageField value={a.twitter_image_url ?? null} onChange={(u) => update("twitter_image_url", u)} folder="social" />
                </div>
              </details>
              <div>
                <p className="mb-2 text-sm font-semibold text-ink">SEO checklist · {score}/100</p>
                <ul className="space-y-1.5">
                  {checks.map((c) => (
                    <li key={c.label} className="flex items-start gap-2 text-[13px]">
                      {c.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" /> : <Circle className="mt-0.5 size-4 shrink-0 text-subtle" />}
                      <span className={c.ok ? "text-ink-soft" : "text-muted"}>{c.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </TabsContent>

            <TabsContent value="history" className="pb-10">
              {revisions.length ? (
                <ul className="space-y-2">
                  {revisions.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-ink">{r.title}</p>
                        <p className="text-xs text-muted">{r.kind} · <LocalTime value={r.created_at} />{r.author ? ` · ${r.author}` : ""}</p>
                      </div>
                      <Button size="sm" variant="ghost" disabled={pending} onClick={() => restoreRevision(r.id)}><RotateCcw /> Load</Button>
                    </li>
                  ))}
                </ul>
              ) : <p className="py-8 text-center text-sm text-muted">Revisions appear here after the first save.</p>}
            </TabsContent>
          </Tabs>
        </aside>
      </div>

      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent title="Schedule publication" description="The article goes live automatically at this time (your local timezone).">
          <div className="space-y-4">
            <Input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} aria-label="Publish at" />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setScheduleOpen(false)}>Cancel</Button>
              <Button disabled={!scheduleAt || pending} onClick={() => transition("schedule", new Date(scheduleAt).toISOString())}><CalendarClock /> Schedule</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
