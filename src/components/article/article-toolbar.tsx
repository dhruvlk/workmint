"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BookOpen, Bookmark, BookmarkCheck, Check, Link2, Share2, Type, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown";
import { useBookmarks, type SavedArticle } from "@/components/article/bookmarks";
import { cn } from "@/lib/utils";

type Prefs = { size: "sm" | "md" | "lg" | "xl"; font: "serif" | "sans"; leading: "normal" | "relaxed" };
const PREFS_KEY = "wm-reading-prefs";

function applyPrefs(p: Prefs) {
  const el = document.querySelector<HTMLElement>(".article-body");
  if (!el) return;
  el.dataset.size = p.size;
  el.dataset.font = p.font;
  el.dataset.leading = p.leading;
}

function track(event: string, articleId: string, network?: string) {
  const body = JSON.stringify({ event, articleId, properties: network ? { network } : {} });
  try {
    navigator.sendBeacon?.("/api/track/event", new Blob([body], { type: "application/json" }));
  } catch {}
}

const iconBtn = "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] text-muted transition-colors hover:bg-surface-muted hover:text-ink aria-pressed:text-ink data-[state=open]:bg-surface-muted data-[state=open]:text-ink";

export function ArticleToolbar({ url, title, articleId, bookmark, compact = false }: { url: string; title: string; articleId: string; bookmark: Omit<SavedArticle, "saved_at">; compact?: boolean }) {
  const { has, toggle } = useBookmarks();
  const saved = has(bookmark.slug);
  const [copied, setCopied] = useState(false);
  const [focus, setFocus] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>({ size: "md", font: "serif", leading: "normal" });

  useEffect(() => {
    try {
      const p = { size: "md", font: "serif", leading: "normal", ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") } as Prefs;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore persisted reading preferences
      setPrefs(p);
      applyPrefs(p);
    } catch {}
    return () => {
      document.documentElement.dataset.focusMode = "false";
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && document.documentElement.dataset.focusMode === "true") {
        document.documentElement.dataset.focusMode = "false";
        setFocus(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const updatePrefs = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    applyPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {}
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied to clipboard");
      track("share", articleId, "copy");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn’t copy the link");
    }
  };

  const nativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        track("share", articleId, "native");
      } catch {}
    }
  };

  const toggleFocus = () => {
    const next = !focus;
    setFocus(next);
    document.documentElement.dataset.focusMode = String(next);
    if (next) {
      toast("Reading mode on — press Esc to exit");
      document.getElementById("article-body")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const enc = encodeURIComponent;
  const networks = [
    { name: "X", href: `https://x.com/intent/post?url=${enc(url)}&text=${enc(title)}` },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { name: "WhatsApp", href: `https://wa.me/?text=${enc(`${title} ${url}`)}` },
    { name: "Email", href: `mailto:?subject=${enc(title)}&body=${enc(url)}` },
  ];

  return (
    <div className="-mr-2 flex flex-wrap items-center gap-0.5">
      <button
        type="button"
        className={cn(iconBtn, saved && "text-brand")}
        aria-pressed={saved}
        onClick={() => {
          const added = toggle(bookmark);
          toast.success(added ? "Saved to your reading list" : "Removed from your reading list");
          if (added) track("bookmark", articleId);
        }}
      >
        {saved ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}
        <span className="hidden sm:inline">{saved ? "Saved" : "Save"}</span>
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger className={iconBtn} onClick={(e) => {
          if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
            e.preventDefault();
            nativeShare();
          }
        }}>
          <Share2 className="size-4" /> <span className="hidden sm:inline">Share</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>Share this article</DropdownMenuLabel>
          {networks.map((n) => (
            <DropdownMenuItem key={n.name} asChild onSelect={() => track("share", articleId, n.name.toLowerCase())}>
              <a href={n.href} target="_blank" rel="noopener noreferrer">{n.name}</a>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={copy}><Link2 /> Copy link</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <button type="button" className={iconBtn} onClick={copy} aria-label="Copy link" title="Copy link">
        {copied ? <Check className="size-4 text-brand" /> : <Link2 className="size-4" />}
      </button>

      {!compact && (<>
      <DropdownMenu>
        <DropdownMenuTrigger className={iconBtn} aria-label="Reading settings">
          <Type className="size-4" /> <span className="hidden sm:inline">Text</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60 p-3">
          <p className="px-1 text-xs font-medium text-muted">Text size</p>
          <div className="mt-2 grid grid-cols-4 gap-1">
            {(["sm", "md", "lg", "xl"] as const).map((s, i) => (
              <button key={s} type="button" onClick={() => updatePrefs({ size: s })} className={cn("rounded-md border py-1.5 font-serif transition-colors", prefs.size === s ? "border-brand-fill bg-brand-soft text-ink" : "border-border text-muted hover:text-ink")} style={{ fontSize: 12 + i * 2 }} aria-label={`Text size ${s}`}>
                A
              </button>
            ))}
          </div>
          <p className="mt-3 px-1 text-xs font-medium text-muted">Typeface</p>
          <div className="mt-2 grid grid-cols-2 gap-1">
            {(["serif", "sans"] as const).map((f) => (
              <button key={f} type="button" onClick={() => updatePrefs({ font: f })} className={cn("rounded-md border py-1.5 text-sm capitalize transition-colors", f === "serif" ? "font-serif" : "font-sans", prefs.font === f ? "border-brand-fill bg-brand-soft text-ink" : "border-border text-muted hover:text-ink")}>
                {f}
              </button>
            ))}
          </div>
          <p className="mt-3 px-1 text-xs font-medium text-muted">Line spacing</p>
          <div className="mt-2 grid grid-cols-2 gap-1">
            {(["normal", "relaxed"] as const).map((l) => (
              <button key={l} type="button" onClick={() => updatePrefs({ leading: l })} className={cn("rounded-md border py-1.5 text-sm capitalize transition-colors", prefs.leading === l ? "border-brand-fill bg-brand-soft text-ink" : "border-border text-muted hover:text-ink")}>
                {l}
              </button>
            ))}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      <button type="button" className={iconBtn} onClick={toggleFocus} aria-pressed={focus} title="Distraction-free reading">
        <BookOpen className="size-4" />
        <span className="hidden sm:inline">{focus ? "Exit reading mode" : "Reading mode"}</span>
      </button>
      {focus && (
        <button
          type="button"
          onClick={toggleFocus}
          className="fixed bottom-5 right-5 z-50 inline-flex h-10 items-center gap-2 rounded-full border border-border bg-bg-elevated px-4 text-[13px] text-ink shadow-[var(--shadow-lg)] transition-colors hover:border-ink"
        >
          <X className="size-4" /> Exit reading mode
        </button>
      )}
      </>)}
    </div>
  );
}
