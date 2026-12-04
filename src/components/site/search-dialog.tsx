"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Clock, FileText, Folder, Loader2, Search, User, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Suggestion = { kind: "article" | "category" | "author"; label: string; slug: string };
const HISTORY_KEY = "wm-search-history";

export function readHistory(): string[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]").slice(0, 6);
  } catch {
    return [];
  }
}
export function pushHistory(q: string) {
  try {
    const next = [q, ...readHistory().filter((h) => h.toLowerCase() !== q.toLowerCase())].slice(0, 6);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {}
}

const hrefFor = (s: Suggestion) =>
  s.kind === "article" ? `/articles/${s.slug}` : s.kind === "category" ? `/category/${s.slug}` : `/authors/${s.slug}`;
const iconFor = { article: FileText, category: Folder, author: User };

export function SearchDialog({ variant = "icon" }: { variant?: "icon" | "bar" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Suggestion[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "/" && !/input|textarea|select/i.test((e.target as HTMLElement)?.tagName) && !(e.target as HTMLElement)?.isContentEditable) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync from localStorage when opened
    if (open) setHistory(readHistory());
  }, [open]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset results for short queries
      setResults([]);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const json = (await res.json()) as { suggestions: Suggestion[] };
        setResults(json.suggestions ?? []);
        setActive(-1);
      } catch {
        /* aborted */
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const go = useCallback(
    (href: string, term?: string) => {
      if (term) pushHistory(term);
      setOpen(false);
      setQ("");
      router.push(href);
    },
    [router],
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (active >= 0 && results[active]) return go(hrefFor(results[active]), q.trim());
    const term = q.trim();
    if (term) go(`/search?q=${encodeURIComponent(term)}`, term);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, -1));
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger
        className={cn(
          variant === "icon"
            ? "inline-flex size-10 items-center justify-center rounded-full text-ink-soft transition hover:bg-surface-muted hover:text-ink"
            : "group flex h-11 w-full items-center gap-3 rounded-full border border-border bg-surface px-4 text-left text-sm text-subtle shadow-[var(--shadow)] transition hover:border-border-strong",
        )}
        aria-label="Search articles"
      >
        <Search className="size-[18px]" />
        {variant === "bar" && (
          <>
            <span className="flex-1">Search articles, topics, writers…</span>
            <kbd className="hidden rounded-md border border-border px-1.5 py-0.5 font-mono text-[11px] text-subtle sm:inline">⌘K</kbd>
          </>
        )}
      </DialogPrimitive.Trigger>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-50 bg-wm-navy/45 backdrop-blur-[3px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content
              asChild
              forceMount
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                inputRef.current?.focus();
              }}
            >
              <motion.div
                className="fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-1.5rem)] max-w-2xl -translate-x-1/2 overflow-hidden rounded-[var(--radius-card)] border border-border bg-bg-elevated shadow-[var(--shadow-lg)]"
                initial={{ opacity: 0, y: -12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                <DialogPrimitive.Title className="sr-only">Search Workmint</DialogPrimitive.Title>
                <DialogPrimitive.Description className="sr-only">Type to search articles, categories and authors.</DialogPrimitive.Description>
                <form onSubmit={submit} className="flex items-center gap-3 border-b border-border px-5" role="search">
                  {loading ? <Loader2 className="size-5 animate-spin text-brand" /> : <Search className="size-5 text-subtle" />}
                  <input
                    ref={inputRef}
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder="Search Workmint…"
                    className="h-16 flex-1 bg-transparent font-serif text-xl text-ink placeholder:text-subtle focus:outline-none"
                    aria-label="Search query"
                    aria-autocomplete="list"
                    aria-controls="search-suggestions"
                    autoComplete="off"
                    maxLength={120}
                  />
                  <DialogPrimitive.Close className="rounded-md border border-border px-2 py-1 text-[11px] text-subtle hover:text-ink">Esc</DialogPrimitive.Close>
                </form>
                <div className="max-h-[55vh] overflow-y-auto p-2" id="search-suggestions" role="listbox">
                  {q.trim().length < 2 ? (
                    history.length ? (
                      <div className="p-2">
                        <div className="mb-2 flex items-center justify-between px-2">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-subtle">Recent searches</p>
                          <button
                            type="button"
                            className="text-xs text-muted hover:text-ink"
                            onClick={() => {
                              localStorage.removeItem(HISTORY_KEY);
                              setHistory([]);
                            }}
                          >
                            Clear
                          </button>
                        </div>
                        {history.map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => go(`/search?q=${encodeURIComponent(h)}`, h)}
                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-ink-soft hover:bg-surface-muted"
                          >
                            <Clock className="size-4 text-subtle" /> {h}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="px-4 py-8 text-center text-sm text-muted">Start typing to search articles, topics and writers.</p>
                    )
                  ) : results.length === 0 && !loading ? (
                    <div className="px-4 py-8 text-center">
                      <p className="text-sm text-muted">No quick matches for “{q.trim()}”.</p>
                      <button type="button" onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`, q.trim())} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand">
                        Run full search <ArrowRight className="size-4" />
                      </button>
                    </div>
                  ) : (
                    <ul className="space-y-0.5">
                      {results.map((s, i) => {
                        const Icon = iconFor[s.kind];
                        return (
                          <li key={`${s.kind}-${s.slug}`} role="option" aria-selected={i === active}>
                            <button
                              type="button"
                              onMouseEnter={() => setActive(i)}
                              onClick={() => go(hrefFor(s), q.trim())}
                              className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left", i === active ? "bg-surface-muted" : "hover:bg-surface-muted")}
                            >
                              <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
                                <Icon className="size-4" />
                              </span>
                              <span className="flex-1 truncate text-[15px] text-ink">{s.label}</span>
                              <span className="text-[11px] uppercase tracking-wider text-subtle">{s.kind}</span>
                            </button>
                          </li>
                        );
                      })}
                      <li>
                        <button type="button" onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`, q.trim())} className="mt-1 flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-brand hover:bg-surface-muted">
                          See all results for “{q.trim()}” <ArrowRight className="size-4" />
                        </button>
                      </li>
                    </ul>
                  )}
                </div>
                <button type="button" onClick={() => setOpen(false)} className="sr-only">
                  <X /> Close
                </button>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
