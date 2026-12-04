import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getCategories, getSeoSettings } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/site/page-header";
import { CoverImage } from "@/components/site/cover-image";
import { EmptyState } from "@/components/site/empty-state";
import { Stagger, StaggerItem } from "@/components/site/reveal";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings();
  return pageMetadata({ title: "Categories", description: "Explore Workmint by topic: technology, business, finance, AI and more.", path: "/categories", seo });
}

export default async function CategoriesPage() {
  const categories = await getCategories();
  return (
    <>
      <PageHeader eyebrow="Browse" title="Topics" description="Every Workmint story lives in a topic. Pick one and go deeper." />
      <div className="container-page pb-20">
        {categories.length === 0 ? (
          <EmptyState title="No categories yet" />
        ) : (
          <Stagger className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((c) => (
              <StaggerItem key={c.id}>
                <Link href={`/category/${c.slug}`} className="group block">
                  <div className="frame aspect-[3/2]">
                    <CoverImage src={c.image_url} alt="" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="transition-transform duration-700 ease-[var(--ease-premium)] group-hover:scale-[1.015]" />
                  </div>
                  <div className="mt-4 flex items-baseline justify-between gap-4 border-b border-border pb-4">
                    <h2 className="display text-[1.85rem] leading-tight text-ink transition-[font-style] group-hover:italic">{c.name}</h2>
                    <span className="shrink-0 text-[13px] tabular-nums text-muted">{c.article_count ?? 0} {c.article_count === 1 ? "story" : "stories"}</span>
                  </div>
                  {c.description && <p className="mt-3 line-clamp-2 text-[15px] leading-relaxed text-muted">{c.description}</p>}
                  <span className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink">
                    <span className="link-underline group-hover:bg-[length:100%_1px]">Read the latest</span>
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        )}
      </div>
    </>
  );
}
