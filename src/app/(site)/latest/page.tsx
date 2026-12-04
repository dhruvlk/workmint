import type { Metadata } from "next";
import { getArticles, getSeoSettings } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/site/page-header";
import { ArticleGrid } from "@/components/site/article-grid";
import { Pagination, parsePage } from "@/components/site/pagination";

const PER_PAGE = 12;

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings();
  return pageMetadata({ title: "Latest stories", description: "The newest essays, guides and analysis from Workmint.", path: "/latest", seo });
}

export default async function LatestPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = parsePage((await searchParams).page);
  const { items, total } = await getArticles({ limit: PER_PAGE, offset: (page - 1) * PER_PAGE });
  return (
    <>
      <PageHeader eyebrow="Latest" title="Latest articles" description="Everything we’ve published, newest first." />
      <div className="container-page pb-20">
        <ArticleGrid items={items} emptyTitle="No stories yet" />
        <Pagination page={page} totalPages={Math.ceil(total / PER_PAGE)} hrefFor={(p) => (p > 1 ? `/latest?page=${p}` : "/latest")} />
      </div>
    </>
  );
}
