import "server-only";
import { cache } from "react";
import { publicClient } from "@/lib/supabase/public";
import { isSupabaseConfigured } from "@/lib/env";
import { parseSettings, defaultSettings, type SiteSettings } from "@/lib/settings";
import type {
  AdCreative, Article, ArticleCard, Author, Category, CmsPage, NavItem, PublicComment, SeoSettings, Sponsorship,
} from "@/lib/data/types";

/**
 * Public, cookie-less data access.  Everything here runs through RLS as the
 * anonymous role, so drafts and private data can never leak.  Every function
 * degrades to an empty result (and logs) if Supabase is unreachable, so pages
 * render an empty state instead of crashing.
 */

async function safe<T>(label: string, fallback: T, fn: () => Promise<T>): Promise<T> {
  if (!isSupabaseConfigured) return fallback;
  try {
    return await fn();
  } catch (e) {
    console.error(`[data:${label}]`, e instanceof Error ? e.message : e);
    return fallback;
  }
}

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export const CARD_SELECT =
  "id,title,slug,excerpt,cover_image_url,cover_image_alt,published_at,reading_time,view_count,is_featured," +
  "category:categories(id,name,slug,accent_color),author:authors(id,name,slug,avatar_url,designation)," +
  "sponsored:sponsored_content(sponsor_name,sponsor_type)";

type Row = Record<string, unknown>;
const one = <T,>(v: unknown): T | null => (Array.isArray(v) ? ((v[0] as T) ?? null) : ((v as T) ?? null));

export function toCard(r: Row): ArticleCard {
  return {
    id: r.id as string,
    title: r.title as string,
    slug: r.slug as string,
    excerpt: (r.excerpt as string) ?? null,
    cover_image_url: (r.cover_image_url as string) ?? null,
    cover_image_alt: (r.cover_image_alt as string) ?? null,
    published_at: (r.published_at as string) ?? null,
    reading_time: (r.reading_time as number) ?? 1,
    view_count: (r.view_count as number) ?? 0,
    is_featured: Boolean(r.is_featured),
    category: one(r.category),
    author: one(r.author),
    sponsored: one(r.sponsored),
  };
}

// ---------------------------------------------------------------------------
// Settings & navigation
// ---------------------------------------------------------------------------
export const getSiteSettings = cache(async (): Promise<SiteSettings> =>
  safe("settings", defaultSettings, async () => {
    const rows = must(await publicClient().from("site_settings").select("key,value"));
    return parseSettings(rows as { key: string; value: unknown }[]);
  }),
);

const fallbackSeo: SeoSettings = {
  site_title: "Workmint",
  title_template: "%s · Workmint",
  site_description: defaultSettings.general.description,
  default_keywords: [],
  default_og_image: null,
  canonical_base_url: null,
  home_seo_title: null,
  home_meta_description: null,
  twitter_handle: null,
  organization_name: "Workmint",
  organization_logo: null,
  google_verification: null,
  bing_verification: null,
  index_site: true,
};

export const getSeoSettings = cache(async (): Promise<SeoSettings> =>
  safe("seo", fallbackSeo, async () => {
    const row = must(await publicClient().from("seo_settings").select("*").eq("id", 1).maybeSingle());
    return { ...fallbackSeo, ...((row as unknown as Partial<SeoSettings>) ?? {}) };
  }),
);

const fallbackNav: NavItem[] = [
  ["Home", "/"], ["Explore", "/explore"], ["Categories", "/categories"],
  ["Trending", "/trending"], ["About", "/about"],
].map(([label, href], i) => ({ id: `f${i}`, label, href, location: "header", open_in_new_tab: false, sort_order: i }));

export const getNavigation = cache(async () =>
  safe("nav", { header: fallbackNav, footer_explore: [], footer_company: [], footer_legal: [] } as Record<string, NavItem[]>, async () => {
    const rows = must(
      await publicClient()
        .from("navigation_items")
        .select("id,label,href,location,open_in_new_tab,sort_order")
        .eq("is_active", true)
        .is("parent_id", null)
        .order("sort_order"),
    ) as NavItem[];
    const grouped: Record<string, NavItem[]> = { header: [], footer_explore: [], footer_company: [], footer_legal: [] };
    rows.forEach((r) => (grouped[r.location] ??= []).push(r));
    if (!grouped.header.length) grouped.header = fallbackNav;
    return grouped;
  }),
);

// ---------------------------------------------------------------------------
// Articles
// ---------------------------------------------------------------------------
export interface ArticleQuery {
  limit?: number;
  offset?: number;
  categoryIds?: string[];
  authorId?: string;
  tagId?: string;
  featured?: boolean;
  editorsPick?: boolean;
  trending?: boolean;
  sponsoredOnly?: boolean;
  excludeIds?: string[];
  order?: "latest" | "popular" | "oldest";
  sinceDays?: number;
}

export async function getArticles(q: ArticleQuery = {}): Promise<{ items: ArticleCard[]; total: number }> {
  return safe("articles", { items: [], total: 0 }, async () => {
    const limit = Math.min(q.limit ?? 12, 48);
    const offset = q.offset ?? 0;
    let select = CARD_SELECT;
    if (q.tagId) select += ",article_tags!inner(tag_id)";
    if (q.sponsoredOnly) select = select.replace("sponsored:sponsored_content(", "sponsored:sponsored_content!inner(");
    let query = publicClient().from("articles").select(select, { count: "exact" });
    if (q.categoryIds?.length) query = query.in("category_id", q.categoryIds);
    if (q.authorId) query = query.eq("author_id", q.authorId);
    if (q.tagId) query = query.eq("article_tags.tag_id", q.tagId);
    if (q.featured) query = query.eq("is_featured", true);
    if (q.editorsPick) query = query.eq("is_editors_pick", true);
    if (q.trending) query = query.eq("is_trending", true);
    if (q.excludeIds?.length) query = query.not("id", "in", `(${q.excludeIds.join(",")})`);
    if (q.sinceDays) query = query.gte("published_at", new Date(Date.now() - q.sinceDays * 864e5).toISOString());
    if (q.order === "popular") query = query.order("view_count", { ascending: false });
    query = query.order("published_at", { ascending: q.order === "oldest" });
    const res = await query.range(offset, offset + limit - 1);
    const data = must(res) as unknown as Row[];
    return { items: data.map(toCard), total: res.count ?? data.length };
  });
}

/** Manually-flagged trending first, topped up with the most-read recent pieces. */
export async function getTrending(limit = 6) {
  const flagged = await getArticles({ trending: true, limit });
  if (flagged.items.length >= limit) return flagged.items;
  const extra = await getArticles({
    order: "popular", sinceDays: 60, limit: limit - flagged.items.length,
    excludeIds: flagged.items.map((a) => a.id),
  });
  return [...flagged.items, ...extra.items];
}

export const getArticleBySlug = cache(async (slug: string): Promise<Article | null> =>
  safe("article", null, async () => {
    const row = must(
      await publicClient()
        .from("articles")
        .select(
          "*,category:categories(id,name,slug,accent_color),author:authors(id,name,slug,avatar_url,designation,bio,social_links)," +
            "tags:article_tags(tag:tags(id,name,slug)),sponsorship:sponsored_content(sponsor_type,sponsor_name,sponsor_url,sponsor_logo_url,disclosure_text,disclosure_position,link_rel,start_at,end_at)",
        )
        .eq("slug", slug)
        .maybeSingle(),
    ) as Row | null;
    if (!row) return null;
    const card = toCard(row);
    const tags = ((row.tags as { tag: unknown }[]) ?? []).map((t) => one<{ id: string; name: string; slug: string }>(t.tag)).filter(Boolean) as Article["tags"];
    const sponsorship = one<Sponsorship & { start_at: string | null; end_at: string | null }>(row.sponsorship);
    return {
      ...(row as unknown as Article),
      ...card,
      author: one(row.author),
      tags,
      sponsorship,
      secondary_keywords: (row.secondary_keywords as string[]) ?? [],
      schema_extra: (row.schema_extra as Record<string, unknown>) ?? {},
    };
  }),
);

export async function getRelatedArticles(article: Pick<Article, "id" | "category" | "tags">, limit = 3) {
  const sameCat = article.category
    ? await getArticles({ categoryIds: [article.category.id], excludeIds: [article.id], limit })
    : { items: [] as ArticleCard[] };
  if (sameCat.items.length >= limit) return sameCat.items;
  const more = await getArticles({ excludeIds: [article.id, ...sameCat.items.map((a) => a.id)], limit: limit - sameCat.items.length });
  return [...sameCat.items, ...more.items];
}

export async function getAdjacentArticles(publishedAt: string | null) {
  return safe("adjacent", { prev: null as ArticleCard | null, next: null as ArticleCard | null }, async () => {
    if (!publishedAt) return { prev: null, next: null };
    const client = publicClient();
    const [prev, next] = await Promise.all([
      client.from("articles").select(CARD_SELECT).lt("published_at", publishedAt).order("published_at", { ascending: false }).limit(1),
      client.from("articles").select(CARD_SELECT).gt("published_at", publishedAt).lte("published_at", new Date().toISOString()).order("published_at", { ascending: true }).limit(1),
    ]);
    const p = (must(prev) as unknown as Row[])[0];
    const n = (must(next) as unknown as Row[])[0];
    return { prev: p ? toCard(p) : null, next: n ? toCard(n) : null };
  });
}

export async function getPublishedArticleById(id: string) {
  return safe("article-by-id", null as ArticleCard | null, async () => {
    const r = must(await publicClient().from("articles").select(CARD_SELECT).eq("id", id).maybeSingle()) as unknown as Row | null;
    return r ? toCard(r) : null;
  });
}

// ---------------------------------------------------------------------------
// Taxonomy & people
// ---------------------------------------------------------------------------
export const getCategories = cache(async (): Promise<Category[]> =>
  safe("categories", [], async () => {
    const rows = must(
      await publicClient()
        .from("categories")
        .select("id,name,slug,description,image_url,accent_color,seo_title,seo_description,parent_id,sort_order,articles(count)")
        .eq("status", "active")
        .order("sort_order")
        .order("name"),
    ) as Row[];
    return rows.map((r) => ({
      ...(r as unknown as Category),
      article_count: ((r.articles as { count: number }[]) ?? [])[0]?.count ?? 0,
    }));
  }),
);

export const getCategoryBySlug = cache(async (slug: string) => {
  const all = await getCategories();
  return all.find((c) => c.slug === slug) ?? null;
});

export const getAuthors = cache(async (featuredOnly = false): Promise<Author[]> =>
  safe("authors", [], async () => {
    let q = publicClient()
      .from("authors")
      .select("id,name,slug,designation,bio,avatar_url,social_links,is_featured")
      .eq("status", "active")
      .order("name");
    if (featuredOnly) q = q.eq("is_featured", true);
    return must(await q) as Author[];
  }),
);

export const getAuthorBySlug = cache(async (slug: string) =>
  safe("author", null as Author | null, async () =>
    must(
      await publicClient()
        .from("authors")
        .select("id,name,slug,designation,bio,avatar_url,social_links,is_featured")
        .eq("slug", slug)
        .eq("status", "active")
        .maybeSingle(),
    ) as Author | null,
  ),
);

export const getTagBySlug = cache(async (slug: string) =>
  safe("tag", null as { id: string; name: string; slug: string; description: string | null } | null, async () =>
    must(await publicClient().from("tags").select("id,name,slug,description").eq("slug", slug).maybeSingle()) as {
      id: string; name: string; slug: string; description: string | null;
    } | null,
  ),
);

export const getPopularTags = cache(async (limit = 20) =>
  safe("tags", [] as { id: string; name: string; slug: string; count: number }[], async () => {
    const rows = must(await publicClient().from("tags").select("id,name,slug,article_tags(count)").limit(200)) as Row[];
    return rows
      .map((r) => ({ id: r.id as string, name: r.name as string, slug: r.slug as string, count: ((r.article_tags as { count: number }[]) ?? [])[0]?.count ?? 0 }))
      .filter((t) => t.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }),
);

// ---------------------------------------------------------------------------
// CMS pages, comments, ads
// ---------------------------------------------------------------------------
export const getPage = cache(async (slug: string) =>
  safe("page", null as CmsPage | null, async () =>
    must(
      await publicClient()
        .from("pages")
        .select("id,slug,title,summary,content_html,seo_title,meta_description,robots_index,updated_at")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle(),
    ) as CmsPage | null,
  ),
);

export async function getApprovedComments(articleId: string) {
  return safe("comments", [] as PublicComment[], async () =>
    must(
      await publicClient()
        .from("public_comments")
        .select("id,article_id,parent_id,author_name,content,is_staff_reply,created_at")
        .eq("article_id", articleId)
        .order("created_at", { ascending: true })
        .limit(500),
    ) as PublicComment[],
  );
}

export async function getAds(keys: string[], opts: { categoryId?: string | null; path?: string } = {}) {
  return safe("ads", {} as Record<string, AdCreative[]>, async () => {
    const rows = must(
      await publicClient().rpc("get_ads_for_placements", {
        p_keys: keys,
        p_category_id: opts.categoryId ?? null,
        p_path: opts.path ?? null,
      }),
    ) as AdCreative[];
    const grouped: Record<string, AdCreative[]> = {};
    for (const r of rows ?? []) (grouped[r.placement_key] ??= []).push(r);
    return grouped;
  });
}

export async function getPlacementInventory() {
  return safe("placements", [] as { key: string; name: string; description: string | null; page_scope: string; desktop_size: string | null; mobile_size: string | null }[], async () =>
    must(
      await publicClient()
        .from("ad_placements")
        .select("key,name,description,page_scope,desktop_size,mobile_size")
        .order("sort_order"),
    ) as { key: string; name: string; description: string | null; page_scope: string; desktop_size: string | null; mobile_size: string | null }[],
  );
}

export async function getSitemapData() {
  return safe("sitemap", { articles: [] as { slug: string; updated_at: string; robots_index: boolean; canonical_url: string | null }[], categories: [] as { slug: string; updated_at: string }[], authors: [] as { slug: string; updated_at: string }[], pages: [] as { slug: string; updated_at: string; robots_index: boolean; show_in_sitemap: boolean }[], tags: [] as { slug: string; updated_at: string }[] }, async () => {
    const c = publicClient();
    const [a, cat, au, p, t] = await Promise.all([
      c.from("articles").select("slug,updated_at,robots_index,canonical_url").order("published_at", { ascending: false }).limit(5000),
      c.from("categories").select("slug,updated_at").eq("status", "active"),
      c.from("authors").select("slug,updated_at").eq("status", "active"),
      c.from("pages").select("slug,updated_at,robots_index,show_in_sitemap").eq("status", "published"),
      c.from("tags").select("slug,updated_at").limit(2000),
    ]);
    return {
      articles: must(a) as { slug: string; updated_at: string; robots_index: boolean; canonical_url: string | null }[],
      categories: must(cat) as { slug: string; updated_at: string }[],
      authors: must(au) as { slug: string; updated_at: string }[],
      pages: must(p) as { slug: string; updated_at: string; robots_index: boolean; show_in_sitemap: boolean }[],
      tags: must(t) as { slug: string; updated_at: string }[],
    };
  });
}

export async function searchArticles(query: string, limit = 12, offset = 0) {
  return safe("search", { items: [] as ArticleCard[], total: 0 }, async () => {
    const rows = must(await publicClient().rpc("search_articles", { p_query: query, p_limit: limit, p_offset: offset })) as Row[];
    const out: { items: ArticleCard[]; total: number } = {
      total: Number(rows[0]?.total_count ?? 0),
      items: rows.map((r) => ({
        id: r.id as string, title: r.title as string, slug: r.slug as string, excerpt: (r.excerpt as string) ?? null,
        cover_image_url: (r.cover_image_url as string) ?? null, cover_image_alt: (r.cover_image_alt as string) ?? null,
        published_at: r.published_at as string, reading_time: r.reading_time as number,
        category: r.category_slug ? { id: "", name: r.category_name as string, slug: r.category_slug as string } : null,
        author: r.author_slug ? { id: "", name: r.author_name as string, slug: r.author_slug as string } : null,
      })),
    };
    return out;
  });
}
