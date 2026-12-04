"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { pushHistory } from "@/components/site/search-dialog";

export function SearchForm({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const term = q.trim();
        if (!term) return;
        pushHistory(term);
        router.push(`/search?q=${encodeURIComponent(term)}`);
      }}
      className="flex h-14 items-center gap-3 rounded-full border border-border bg-surface pl-5 pr-2 shadow-[var(--shadow)] focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20"
    >
      <Search className="size-5 text-subtle" />
      <label htmlFor="search-q" className="sr-only">Search</label>
      <input id="search-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search articles, topics, writers…" className="h-full flex-1 bg-transparent text-[16px] text-ink placeholder:text-subtle focus:outline-none" maxLength={120} />
      <button type="submit" className="h-10 rounded-full bg-brand-strong px-5 text-sm font-medium text-brand-contrast transition hover:bg-brand-strong-hover dark:text-brand-contrast">Search</button>
    </form>
  );
}
