import type { Metadata } from "next";
import Link from "next/link";
import { Folder, User } from "lucide-react";
import { getCategories, getAuthors, getSeoSettings, searchArticles } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { HorizontalCard } from "@/components/site/article-cards";
import { EmptyState } from "@/components/site/empty-state";
import { Pagination, parsePage } from "@/components/site/pagination";
import { SearchForm } from "@/components/site/search-form";

const PER_PAGE = 10;

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string }> }): Promise<Metadata> {
  const [{ q }, seo] = await Promise.all([searchParams, getSeoSettings()]);
  return { ...pageMetadata({ title: q ? `Search: ${q.slice(0, 60)}` : "Search", path: "/search", seo, noindex: true }) };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 120);
  const page = parsePage(sp.page);
  const [results, categories, authors] = q.length >= 2
    ? await Promise.all([searchArticles(q, PER_PAGE, (page - 1) * PER_PAGE), getCategories(), getAuthors()])
    : [{ items: [], total: 0 }, [], []];
  const needle = q.toLowerCase();
  const catHits = categories.filter((c) => c.name.toLowerCase().includes(needle)).slice(0, 4);
  const authorHits = authors.filter((a) => a.name.toLowerCase().includes(needle)).slice(0, 4);

  return (
    <div className="container-page pb-20 pt-12 sm:pt-16">
      <p className="kicker text-brand">Search</p>
      <h1 className="display mt-3 text-[2.6rem] leading-[1.05] text-ink sm:text-[3.5rem]">
        {q ? <>Results for <em className="italic">“{q}”</em></> : <>Search Workmint</>}
      </h1>
      <div className="mt-6 max-w-2xl"><SearchForm initial={q} /></div>

      {q.length < 2 ? (
        <p className="mt-10 text-muted">Type at least two characters to search articles, topics and writers.</p>
      ) : (
        <div className="mt-12 grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="mb-2 border-b border-border pb-4 text-[13px] text-muted" aria-live="polite">{results.total} {results.total === 1 ? "article" : "articles"} found</p>
            {results.items.length === 0 ? (
              <EmptyState title="No articles found" description="Try different keywords, check the spelling, or browse by topic instead.">
                <Link href="/categories" className="text-sm font-medium text-ink underline decoration-brand-fill underline-offset-4">Browse topics →</Link>
              </EmptyState>
            ) : (
              <div className="divide-y divide-border">
                {results.items.map((a) => <HorizontalCard key={a.id} a={a} className="py-6" />)}
              </div>
            )}
            <Pagination page={page} totalPages={Math.ceil(results.total / PER_PAGE)} hrefFor={(p) => `/search?q=${encodeURIComponent(q)}${p > 1 ? `&page=${p}` : ""}`} />
          </div>
          <aside className="space-y-8 lg:col-span-4">
            {catHits.length > 0 && (
              <div className="border-t border-ink/80 pt-4">
                <h2 className="kicker text-muted">Matching topics</h2>
                <ul className="mt-3 space-y-1">
                  {catHits.map((c) => (
                    <li key={c.id}><Link href={`/category/${c.slug}`} className="flex items-center gap-2 py-2 text-ink-soft hover:text-ink"><Folder className="size-4 text-muted" /> {c.name}</Link></li>
                  ))}
                </ul>
              </div>
            )}
            {authorHits.length > 0 && (
              <div className="border-t border-ink/80 pt-4">
                <h2 className="kicker text-muted">Matching writers</h2>
                <ul className="mt-3 space-y-1">
                  {authorHits.map((a) => (
                    <li key={a.id}><Link href={`/authors/${a.slug}`} className="flex items-center gap-2 py-2 text-ink-soft hover:text-ink"><User className="size-4 text-muted" /> {a.name}</Link></li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
