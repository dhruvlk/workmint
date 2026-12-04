import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAds, getArticles, getCategories, getCategoryBySlug, getSeoSettings, getSiteSettings } from "@/lib/data/public";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/site/page-header";
import { ArticleGrid } from "@/components/site/article-grid";
import { Pagination, parsePage } from "@/components/site/pagination";
import { AdSlot } from "@/components/site/ad-slot";
import { JsonLd } from "@/components/site/json-ld";
import { FeaturedCard } from "@/components/site/article-cards";

export const revalidate = 60;
const PER_PAGE = 12;

export async function generateStaticParams() {
  return (await getCategories()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [c, seo] = await Promise.all([getCategoryBySlug(slug), getSeoSettings()]);
  if (!c) return { title: "Category not found", robots: { index: false } };
  return pageMetadata({ title: c.seo_title || c.name, description: c.seo_description || c.description, path: `/category/${c.slug}`, seo });
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const { slug } = await params;
  const page = parsePage((await searchParams).page);
  const [category, all] = await Promise.all([getCategoryBySlug(slug), getCategories()]);
  if (!category) notFound();
  const children = all.filter((c) => c.parent_id === category.id);
  const ids = [category.id, ...children.map((c) => c.id)];
  const [{ items, total }, settings, seo, ads] = await Promise.all([
    getArticles({ categoryIds: ids, limit: PER_PAGE, offset: (page - 1) * PER_PAGE }),
    getSiteSettings(),
    getSeoSettings(),
    getAds(["category_top", "category_in_feed"], { categoryId: category.id, path: `/category/${category.slug}` }),
  ]);
  const adsense = settings.integrations.adsense_client_id;
  const consent = settings.integrations.consent_required;
  const [lead, ...rest] = page === 1 ? items : [undefined, ...items];

  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Categories", path: "/categories" }, { name: category.name, path: `/category/${category.slug}` }], seo)} />
      <PageHeader eyebrow="Topic" title={category.name} description={category.description}>
        {children.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {children.map((c) => (
              <Link key={c.id} href={`/category/${c.slug}`} className="rounded-full border border-border px-3 py-1 text-[13px] text-ink-soft transition-colors hover:border-ink hover:text-ink">{c.name}</Link>
            ))}
          </div>
        )}
      </PageHeader>
      <div className="container-page pb-20">
        <AdSlot ads={ads.category_top} adsenseClient={adsense} consentRequired={consent} className="mb-10" />
        {lead && <div className="mb-14 border-b border-border pb-14"><FeaturedCard a={lead} priority className="mx-auto max-w-4xl" /></div>}
        {(!lead || rest.length > 0) && <ArticleGrid
          items={rest.filter(Boolean) as typeof items}
          emptyTitle="No stories in this topic yet"
          insertAfter={5}
          insert={<AdSlot ads={ads.category_in_feed} adsenseClient={adsense} consentRequired={consent} />}
        />}
        <Pagination page={page} totalPages={Math.ceil(total / PER_PAGE)} hrefFor={(p) => `/category/${category.slug}${p > 1 ? `?page=${p}` : ""}`} />
      </div>
    </>
  );
}
