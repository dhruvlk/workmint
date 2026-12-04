import type { Metadata } from "next";
import Link from "next/link";
import { getArticles, getAuthors, getCategories, getSeoSettings } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/site/page-header";

export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings();
  return pageMetadata({ title: "Sitemap", description: "Every section, topic, writer and story on Workmint.", path: "/sitemap", seo });
}

const sitePages = [
  ["Home", "/"], ["Explore", "/explore"], ["Latest", "/latest"], ["Trending", "/trending"], ["Categories", "/categories"],
  ["Writers", "/authors"], ["Search", "/search"], ["Saved articles", "/saved"], ["About", "/about"], ["Contact", "/contact"],
  ["Advertise with us", "/advertise"], ["Write for us", "/write-for-us"], ["Editorial policy", "/editorial-policy"],
  ["Privacy policy", "/privacy-policy"], ["Terms & conditions", "/terms"], ["Cookie policy", "/cookie-policy"], ["Disclaimer", "/disclaimer"],
  ["RSS feed", "/feed.xml"], ["XML sitemap", "/sitemap.xml"],
];

export default async function HtmlSitemap() {
  const [categories, authors, articles] = await Promise.all([getCategories(), getAuthors(), getArticles({ limit: 48 })]);
  const col = (title: string, links: [string, string][]) => (
    <section>
      <h2 className="display border-t border-ink/80 pt-3 text-[1.6rem] text-ink">{title}</h2>
      <ul className="mt-4 space-y-2">
        {links.map(([label, href]) => (
          <li key={href}><Link href={href} className="link-underline text-[15px] text-ink-soft hover:text-ink">{label}</Link></li>
        ))}
      </ul>
    </section>
  );
  return (
    <>
      <PageHeader eyebrow="Sitemap" title="Everything on Workmint" />
      <div className="container-page grid gap-12 pb-20 sm:grid-cols-2 lg:grid-cols-4">
        {col("Pages", sitePages as [string, string][])}
        {col("Topics", categories.map((c) => [c.name, `/category/${c.slug}`]))}
        {col("Writers", authors.map((a) => [a.name, `/authors/${a.slug}`]))}
        {col("Recent stories", articles.items.map((a) => [a.title, `/articles/${a.slug}`]))}
      </div>
    </>
  );
}
