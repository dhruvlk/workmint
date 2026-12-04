"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ListTree } from "lucide-react";
import type { TocItem } from "@/lib/html";
import { cn } from "@/lib/utils";

export function TableOfContents({ items, variant = "sidebar" }: { items: TocItem[]; variant?: "sidebar" | "inline" }) {
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-90px 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  if (items.length < 2) return null;

  const list = (
    <ol className="space-y-0.5 border-l border-border">
      {items.map((it) => (
        <li key={it.id}>
          <a
            href={`#${it.id}`}
            onClick={() => setOpen(false)}
            className={cn(
              "-ml-px block border-l py-1.5 text-[13px] leading-snug transition-colors duration-200",
              it.level === 3 ? "pl-7" : "pl-4",
              active === it.id ? "border-l-2 border-brand-fill font-medium text-ink" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {it.text}
          </a>
        </li>
      ))}
    </ol>
  );

  if (variant === "inline") {
    return (
      <nav aria-label="Table of contents" className="chrome-hide rounded-[var(--radius-card)] border border-border bg-bg-elevated xl:hidden">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-ink">
          <span className="inline-flex items-center gap-2"><ListTree className="size-4 text-muted" /> In this article</span>
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
        </button>
        {open && <div className="px-4 pb-4">{list}</div>}
      </nav>
    );
  }
  return (
    <nav aria-label="Table of contents" className="chrome-hide">
      <p className="kicker mb-3 text-muted">In this article</p>
      {list}
    </nav>
  );
}
