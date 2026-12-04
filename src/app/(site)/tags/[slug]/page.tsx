import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getArticles, getSeoSettings, getTagBySlug } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/site/page-header";
import { ArticleGrid } from "@/components/site/article-grid";
import { Pagination, parsePage } from "@/components/site/pagination";

export const revalidate = 120;
const PER_PAGE = 12;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [t, seo] = await Promise.all([getTagBySlug(slug), getSeoSettings()]);
  if (!t) return { title: "Tag not found", robots: { index: false } };
  return pageMetadata({ title: `#${t.name}`, description: t.description || `Workmint stories tagged ${t.name}.`, path: `/tags/${t.slug}`, seo });
}

export default async function TagPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const { slug } = await params;
  const page = parsePage((await searchParams).page);
  const tag = await getTagBySlug(slug);
  if (!tag) notFound();
  const { items, total } = await getArticles({ tagId: tag.id, limit: PER_PAGE, offset: (page - 1) * PER_PAGE });
  return (
    <>
      <PageHeader eyebrow="Tag" title={`#${tag.name}`} description={tag.description ?? `${total} ${total === 1 ? "story" : "stories"}`} />
      <div className="container-page pb-20">
        <ArticleGrid items={items} emptyTitle="No stories with this tag yet" />
        <Pagination page={page} totalPages={Math.ceil(total / PER_PAGE)} hrefFor={(p) => `/tags/${tag.slug}${p > 1 ? `?page=${p}` : ""}`} />
      </div>
    </>
  );
}
