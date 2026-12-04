import type { Metadata } from "next";
import { getArticles, getSeoSettings, getTrending } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { SectionHeading } from "@/components/site/section-heading";
import { PageHeader } from "@/components/site/page-header";
import { FeaturedCard, TrendingCard } from "@/components/site/article-cards";
import { EmptyState } from "@/components/site/empty-state";
import { Stagger, StaggerItem } from "@/components/site/reveal";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings();
  return pageMetadata({ title: "Trending", description: "The Workmint stories readers are talking about right now.", path: "/trending", seo });
}

export default async function TrendingPage() {
  const [trending, allTime] = await Promise.all([getTrending(10), getArticles({ order: "popular", limit: 6 })]);
  const [lead, ...rest] = trending;
  return (
    <>
      <PageHeader eyebrow="Trending" title="Trending" description="Selected by our editors and by what Workmint readers are finishing this month." />
      <div className="container-page pb-20">
        {!lead ? (
          <EmptyState title="Nothing trending yet" description="Trending stories appear as readers discover them." />
        ) : (
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7"><FeaturedCard a={lead} priority /></div>
            <Stagger className="divide-y divide-border border-t border-border lg:col-span-5 lg:border-t-0">
              {rest.map((a, i) => <StaggerItem key={a.id}><TrendingCard a={a} rank={i + 2} className="[&>a]:first:pt-0" /></StaggerItem>)}
            </Stagger>
          </div>
        )}
        {allTime.items.length > 0 && (
          <section className="mt-20" aria-labelledby="alltime-h">
            <SectionHeading id="alltime-h" title="Most read of all time" />
            <ol className="grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
              {allTime.items.map((a, i) => <li key={a.id} className="border-b border-border"><TrendingCard a={a} rank={i + 1} /></li>)}
            </ol>
          </section>
        )}
      </div>
    </>
  );
}
