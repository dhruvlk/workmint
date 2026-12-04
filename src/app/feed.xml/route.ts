import { getArticles, getSeoSettings, getSiteSettings } from "@/lib/data/public";
import { siteUrl } from "@/lib/seo";

export const revalidate = 600;

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

export async function GET() {
  const [seo, settings, { items }] = await Promise.all([getSeoSettings(), getSiteSettings(), getArticles({ limit: 30 })]);
  const base = siteUrl(seo);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${esc(seo.site_title)}</title>
<link>${base}</link>
<description>${esc(seo.site_description || settings.general.description)}</description>
<language>en</language>
<atom:link href="${base}/feed.xml" rel="self" type="application/rss+xml"/>
<lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items
  .map(
    (a) => `<item>
<title>${esc(a.title)}</title>
<link>${base}/articles/${a.slug}</link>
<guid isPermaLink="true">${base}/articles/${a.slug}</guid>
${a.published_at ? `<pubDate>${new Date(a.published_at).toUTCString()}</pubDate>` : ""}
${a.author ? `<dc:creator>${esc(a.author.name)}</dc:creator>` : ""}
${a.category ? `<category>${esc(a.category.name)}</category>` : ""}
<description>${esc(a.excerpt ?? "")}${a.sponsored ? esc(" [Sponsored]") : ""}</description>
</item>`,
  )
  .join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
}
