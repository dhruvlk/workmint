import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({ page, totalPages, hrefFor }: { page: number; totalPages: number; hrefFor: (p: number) => string }) {
  if (totalPages <= 1) return null;
  const pages: (number | "…")[] = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) pages.push(p);
    else if (pages[pages.length - 1] !== "…") pages.push("…");
  }
  const btn = "inline-flex h-10 min-w-10 items-center justify-center rounded-full border px-3 text-[14px] tabular-nums transition-colors";
  return (
    <nav aria-label="Pagination" className="mt-14 flex items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className={cn(btn, "border-transparent text-muted hover:border-border hover:text-ink")} aria-label="Previous page"><ChevronLeft className="size-4" /></Link>
      ) : (
        <span className={cn(btn, "border-border opacity-40")} aria-hidden><ChevronLeft className="size-4" /></span>
      )}
      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`e${i}`} className="px-2 text-subtle">…</span>
        ) : (
          <Link key={p} href={hrefFor(p)} aria-current={p === page ? "page" : undefined} className={cn(btn, p === page ? "border-brand-strong bg-brand-strong text-brand-contrast" : "border-transparent text-muted hover:border-border hover:text-ink")}>
            {p}
          </Link>
        ),
      )}
      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} rel="next" className={cn(btn, "border-transparent text-muted hover:border-border hover:text-ink")} aria-label="Next page"><ChevronRight className="size-4" /></Link>
      ) : (
        <span className={cn(btn, "border-border opacity-40")} aria-hidden><ChevronRight className="size-4" /></span>
      )}
    </nav>
  );
}

export function parsePage(v: string | string[] | undefined) {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 0 && n < 10000 ? n : 1;
}
