import type { Metadata } from "next";
import Link from "next/link";
import { getArticles, getCategories, getPopularTags, getSeoSettings } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/site/page-header";
import { ArticleGrid } from "@/components/site/article-grid";
import { Pagination, parsePage } from "@/components/site/pagination";
import { cn } from "@/lib/utils";

const PER_PAGE = 12;
const FILTERS = [
  { key: "all", label: "Everything" },
  { key: "featured", label: "Featured" },
  { key: "editors-picks", label: "Editor's picks" },
  { key: "popular", label: "Most read" },
] as const;

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings();
  return pageMetadata({ title: "Explore", description: "Browse every Workmint story by topic, popularity and editorial selection.", path: "/explore", seo });
}

export default async function ExplorePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const filter = (typeof sp.filter === "string" && FILTERS.some((f) => f.key === sp.filter) ? sp.filter : "all") as (typeof FILTERS)[number]["key"];
  const topic = typeof sp.topic === "string" ? sp.topic : undefined;
  const [categories, tags] = await Promise.all([getCategories(), getPopularTags(16)]);
  const cat = topic ? categories.find((c) => c.slug === topic) : undefined;
  const { items, total } = await getArticles({
    limit: PER_PAGE,
    offset: (page - 1) * PER_PAGE,
    featured: filter === "featured",
    editorsPick: filter === "editors-picks",
    order: filter === "popular" ? "popular" : "latest",
    categoryIds: cat ? [cat.id] : undefined,
  });
  const qs = (p: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { filter, topic: cat?.slug, ...p };
    Object.entries(merged).forEach(([k, v]) => v && v !== "all" && params.set(k, v));
    const s = params.toString();
    return `/explore${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader eyebrow="Explore" title="Explore every story" description="Filter by topic or browse what our editors and readers love most." />
      <div className="container-page pb-20">
        <div className="flex flex-col gap-5">
          <div className="flex gap-6 overflow-x-auto border-b border-border" role="tablist" aria-label="Filter stories">
            {FILTERS.map((f) => (
              <Link key={f.key} href={qs({ filter: f.key, page: undefined })} role="tab" aria-selected={filter === f.key}
                className={cn("-mb-px shrink-0 border-b-2 py-3 text-[14px] transition-colors", filter === f.key ? "border-brand-fill font-medium text-ink" : "border-transparent text-muted hover:text-ink")}>
                {f.label}
              </Link>
            ))}
          </div>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <Link href={qs({ topic: undefined, page: undefined })} className={cn("shrink-0 rounded-full border px-3 py-1 text-[13px] transition-colors", !cat ? "border-brand-strong bg-brand-strong font-medium text-brand-contrast" : "border-border text-muted hover:border-ink hover:text-ink")}>All topics</Link>
            {categories.map((c) => (
              <Link key={c.id} href={qs({ topic: c.slug, page: undefined })} className={cn("shrink-0 rounded-full border px-3 py-1 text-[13px] transition-colors", cat?.id === c.id ? "border-brand-strong bg-brand-strong font-medium text-brand-contrast" : "border-border text-muted hover:border-ink hover:text-ink")}>
                {c.name}
              </Link>
            ))}
          </div>
        </div>
        <p className="mb-8 mt-6 text-[13px] text-muted">{total} {total === 1 ? "story" : "stories"}</p>
        <ArticleGrid items={items} emptyTitle="No stories match these filters" emptyDescription="Try another topic or filter." />
        <Pagination page={page} totalPages={Math.ceil(total / PER_PAGE)} hrefFor={(p) => qs({ page: p > 1 ? String(p) : undefined })} />
        {tags.length > 0 && (
          <div className="mt-20 border-t border-border pt-10">
            <h2 className="display text-[1.9rem] text-ink">Popular tags</h2>
            <div className="mt-5 flex flex-wrap gap-2">
              {tags.map((t) => (
                <Link key={t.id} href={`/tags/${t.slug}`} className="rounded-full border border-border px-3 py-1 text-[13px] text-ink-soft transition-colors hover:border-ink hover:text-ink">
                  #{t.name} <span className="text-subtle">{t.count}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
