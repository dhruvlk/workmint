import type { MetadataRoute } from "next";
import { getSeoSettings } from "@/lib/data/public";
import { siteUrl } from "@/lib/seo";

export const revalidate = 3600;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const seo = await getSeoSettings();
  const base = siteUrl(seo);
  if (!seo.index_site) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/preview/", "/login", "/reset-password", "/forgot-password", "/auth/", "/search", "/saved", "/newsletter/"] }],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
