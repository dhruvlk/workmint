import type { MetadataRoute } from "next";
import { getSeoSettings, getSitemapData } from "@/lib/data/public";
import { siteUrl } from "@/lib/seo";

export const revalidate = 600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [seo, data] = await Promise.all([getSeoSettings(), getSitemapData()]);
  if (!seo.index_site) return [];
  const base = siteUrl(seo);
  const now = new Date();
  const fixed = ["", "/explore", "/latest", "/trending", "/categories", "/authors"].map((p) => ({
    url: `${base}${p}`, lastModified: now, changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.7,
  }));
  return [
    ...fixed,
    ...data.articles
      .filter((a) => a.robots_index && !a.canonical_url)
      .map((a) => ({ url: `${base}/articles/${a.slug}`, lastModified: new Date(a.updated_at), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...data.categories.map((c) => ({ url: `${base}/category/${c.slug}`, lastModified: new Date(c.updated_at), changeFrequency: "daily" as const, priority: 0.6 })),
    ...data.authors.map((a) => ({ url: `${base}/authors/${a.slug}`, lastModified: new Date(a.updated_at), changeFrequency: "weekly" as const, priority: 0.5 })),
    ...data.tags.map((t) => ({ url: `${base}/tags/${t.slug}`, lastModified: new Date(t.updated_at), changeFrequency: "weekly" as const, priority: 0.3 })),
    ...data.pages
      .filter((p) => p.robots_index && p.show_in_sitemap)
      .map((p) => ({ url: `${base}/${p.slug}`, lastModified: new Date(p.updated_at), changeFrequency: "monthly" as const, priority: 0.4 })),
  ];
}
