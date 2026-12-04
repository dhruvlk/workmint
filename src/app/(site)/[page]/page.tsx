import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPage, getSeoSettings } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { CmsPageView } from "@/components/site/cms-page";

export const revalidate = 300;

const RESERVED = new Set(["contact", "advertise", "write-for-us"]);

export async function generateStaticParams() {
  return ["about", "privacy-policy", "terms", "disclaimer", "editorial-policy", "cookie-policy"].map((page) => ({ page }));
}

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const { page: slug } = await params;
  const [page, seo] = await Promise.all([getPage(slug), getSeoSettings()]);
  if (!page) return { title: "Page not found", robots: { index: false } };
  return pageMetadata({ title: page.seo_title || page.title, description: page.meta_description || page.summary, path: `/${page.slug}`, seo, noindex: !page.robots_index });
}

export default async function CmsRoute({ params }: { params: Promise<{ page: string }> }) {
  const { page: slug } = await params;
  if (RESERVED.has(slug)) notFound();
  const page = await getPage(slug);
  if (!page) notFound();
  return <CmsPageView page={page} />;
}
