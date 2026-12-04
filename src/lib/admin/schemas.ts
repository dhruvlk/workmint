import "server-only";
import { z } from "zod";
import type { Permission } from "@/lib/auth";
import type { EntityKey } from "@/lib/admin/fields";
import { sanitizeAdHtml, sanitizeRichText } from "@/lib/html";

/** Optional form value. Marked `.optional()` so Zod 4 accepts a key the form never sent. */
const maybe = <T extends readonly [z.ZodType, ...z.ZodType[]]>(options: T) => z.union(options).optional();


// ---- reusable coercions ------------------------------------------------------
const str = (max: number) => z.string().trim().max(max);
const optStr = (max: number) =>
  maybe([z.string(), z.null()]).transform((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null));
const reqStr = (min: number, max: number, label: string) => str(max).min(min, `${label} is required`);
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");
const keySlug = z.string().trim().toLowerCase().regex(/^[a-z0-9_]+$/, "Use lowercase letters, numbers and underscores");
const optUrl = maybe([z.string(), z.null()])
  .transform((v) => (typeof v === "string" && v.trim() ? v.trim() : null))
  .refine((v) => v === null || /^https?:\/\/\S+$/.test(v), "Enter a full URL starting with https://");
const optImage = maybe([z.string(), z.null()])
  .transform((v) => (typeof v === "string" && v.trim() ? v.trim() : null))
  .refine((v) => v === null || /^(https?:\/\/|\/)\S+$/.test(v), "Enter an image URL or upload one");
const optEmail = maybe([z.string(), z.null()])
  .transform((v) => (typeof v === "string" && v.trim() ? v.trim().toLowerCase() : null))
  .refine((v) => v === null || z.email().safeParse(v).success, "Enter a valid email");
const optUuid = maybe([z.string(), z.null()])
  .transform((v) => (typeof v === "string" && v ? v : null))
  .refine((v) => v === null || z.guid().safeParse(v).success, "Invalid selection");
const optNum = (min?: number, max?: number) =>
  maybe([z.number(), z.string(), z.null()]).transform((v, ctx) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    if (!Number.isFinite(n) || (min !== undefined && n < min) || (max !== undefined && n > max)) {
      ctx.addIssue({ code: "custom", message: `Enter a number${min !== undefined ? ` ≥ ${min}` : ""}${max !== undefined ? ` ≤ ${max}` : ""}` });
      return z.NEVER;
    }
    return n;
  });
const int = (def: number, min?: number, max?: number) => optNum(min, max).transform((n) => (n === null ? def : Math.round(n)));
const optDate = maybe([z.string(), z.null()]).transform((v, ctx) => {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) {
    ctx.addIssue({ code: "custom", message: "Invalid date" });
    return z.NEVER;
  }
  return d.toISOString();
});
const optDay = maybe([z.string(), z.null()]).transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null));
const bool = (def: boolean) => maybe([z.boolean(), z.null()]).transform((v) => (typeof v === "boolean" ? v : def));
const color = maybe([z.string(), z.null()])
  .transform((v) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null));
const strArray = (max: number, itemMax = 120) =>
  maybe([z.array(z.string()), z.null()]).transform((v) => (v ?? []).map((s) => s.trim().slice(0, itemMax)).filter(Boolean).slice(0, max));
const uuidArray = maybe([z.array(z.string()), z.null()])
  .transform((v) => (v ?? []).filter((s) => z.guid().safeParse(s).success));
const windowCheck = (o: { start_at?: string | null; end_at?: string | null }) => !o.start_at || !o.end_at || new Date(o.end_at) > new Date(o.start_at);

// ---- entity registry ---------------------------------------------------------
export interface EntityConfig {
  table: string;
  label: string;
  permission: Permission;
  schema: z.ZodType<Record<string, unknown>>;
  revalidate: string[];
  listPath: string;
  /** Columns that are relations handled separately (not written to the table). */
  virtual?: string[];
  titleField: string;
}

export const ENTITIES: Record<EntityKey, EntityConfig> = {
  categories: {
    table: "categories", label: "category", permission: "categories.manage", listPath: "/admin/categories", titleField: "name",
    revalidate: ["/", "/categories", "/category/[slug]", "/explore"],
    schema: z.object({
      name: reqStr(2, 80, "Name"), slug, description: optStr(500), parent_id: optUuid, sort_order: int(0, -10000, 10000),
      accent_color: color, status: z.enum(["active", "inactive"]).default("active"), image_url: optImage,
      seo_title: optStr(120), seo_description: optStr(300),
    }),
  },
  tags: {
    table: "tags", label: "tag", permission: "tags.manage", listPath: "/admin/tags", titleField: "name",
    revalidate: ["/tags/[slug]", "/explore"],
    schema: z.object({ name: reqStr(1, 60, "Name"), slug, description: optStr(300) }),
  },
  authors: {
    table: "authors", label: "author", permission: "authors.manage", listPath: "/admin/authors", titleField: "name",
    revalidate: ["/", "/authors", "/authors/[slug]", "/articles/[slug]"],
    schema: z.object({
      name: reqStr(2, 120, "Name"), slug, designation: optStr(120), email: optEmail, bio: optStr(2000), avatar_url: optImage,
      social_links: maybe([z.record(z.string(), z.string()), z.null()]).transform((v) => {
        const out: Record<string, string> = {};
        for (const [k, val] of Object.entries(v ?? {})) if (/^https?:\/\//.test(val.trim())) out[k.slice(0, 20)] = val.trim().slice(0, 300);
        return out;
      }),
      profile_id: optUuid, status: z.enum(["active", "inactive"]).default("active"), is_featured: bool(false),
    }),
  },
  navigation_items: {
    table: "navigation_items", label: "navigation item", permission: "navigation.manage", listPath: "/admin/navigation", titleField: "label",
    revalidate: ["/"],
    schema: z.object({
      label: reqStr(1, 60, "Label"),
      href: z.string().trim().max(300).refine((v) => /^(\/(?!\/)|https?:\/\/)/.test(v), "Use a path like /about or a full https:// URL"),
      location: z.enum(["header", "footer_explore", "footer_company", "footer_legal"]),
      sort_order: int(0, -10000, 10000), is_active: bool(true), open_in_new_tab: bool(false),
    }),
  },
  pages: {
    table: "pages", label: "page", permission: "pages.manage", listPath: "/admin/pages", titleField: "title",
    revalidate: ["/[page]", "/about", "/contact", "/advertise", "/write-for-us", "/sitemap"],
    schema: z.object({
      title: reqStr(2, 160, "Title"), slug, summary: optStr(400),
      content_html: z.string().max(400_000).transform((v) => sanitizeRichText(v)),
      status: z.enum(["draft", "published"]).default("published"), show_in_sitemap: bool(true),
      seo_title: optStr(120), meta_description: optStr(300), robots_index: bool(true),
    }),
  },
  advertisers: {
    table: "advertisers", label: "advertiser", permission: "advertisers.manage", listPath: "/admin/advertisers", titleField: "company_name",
    revalidate: [],
    schema: z.object({
      company_name: reqStr(2, 160, "Company name"), status: z.enum(["lead", "active", "paused", "inactive"]).default("active"),
      contact_person: optStr(120), email: optEmail, phone: optStr(40), website: optUrl, industry: optStr(80), logo_url: optImage,
      contract_start: optDay, contract_end: optDay, contract_details: optStr(4000), notes: optStr(8000),
    }),
  },
  ad_campaigns: {
    table: "ad_campaigns", label: "campaign", permission: "ads.manage", listPath: "/admin/ads/campaigns", titleField: "name",
    revalidate: ["/", "/articles/[slug]", "/category/[slug]"],
    schema: z
      .object({
        name: reqStr(2, 160, "Name"), advertiser_id: optUuid,
        status: z.enum(["draft", "active", "paused", "completed", "archived"]).default("draft"),
        pricing_model: z.enum(["flat", "cpm", "cpc"]).default("flat"), budget: optNum(0, 1e10),
        currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "3-letter currency code").default("USD"),
        impressions_target: optNum(0, 1e12), clicks_target: optNum(0, 1e12), start_at: optDate, end_at: optDate, notes: optStr(4000),
      })
      .refine(windowCheck, { message: "End must be after start", path: ["end_at"] }),
  },
  advertisements: {
    table: "advertisements", label: "creative", permission: "ads.manage", listPath: "/admin/ads/campaigns", titleField: "name",
    revalidate: ["/", "/articles/[slug]", "/category/[slug]"], virtual: ["placement_ids", "campaign_id"],
    schema: z
      .object({
        campaign_id: optUuid, name: reqStr(2, 160, "Name"),
        ad_type: z.enum(["image", "html", "native", "sponsored_card", "promo_banner", "adsense"]),
        placement_ids: uuidArray, destination_url: optUrl, image_url: optImage, mobile_image_url: optImage, alt_text: optStr(200),
        headline: optStr(160), cta_label: optStr(40), body: optStr(400), sponsor_label: optStr(80),
        html_code: maybe([z.string(), z.null()]).transform((v) => (v && v.trim() ? sanitizeAdHtml(v).slice(0, 20000) : null)),
        adsense_slot: maybe([z.string(), z.null()]).transform((v) => (v && /^\d{6,20}$/.test(v.trim()) ? v.trim() : null)),
        weight: int(1, 1, 100), start_at: optDate, end_at: optDate, is_active: bool(true),
      })
      .refine(windowCheck, { message: "End must be after start", path: ["end_at"] })
      .refine((o) => o.ad_type !== "image" || o.image_url, { message: "Image ads need an image", path: ["image_url"] })
      .refine((o) => o.ad_type !== "html" || o.html_code, { message: "HTML ads need HTML code", path: ["html_code"] })
      .refine((o) => o.ad_type !== "adsense" || o.adsense_slot, { message: "Enter a numeric AdSense slot ID", path: ["adsense_slot"] })
      .refine((o) => !["native", "sponsored_card", "promo_banner"].includes(o.ad_type) || o.headline, { message: "This ad type needs a headline", path: ["headline"] }),
  },
  ad_placements: {
    table: "ad_placements", label: "placement", permission: "ads.manage", listPath: "/admin/ads/placements", titleField: "name",
    revalidate: ["/", "/articles/[slug]", "/category/[slug]", "/advertise"],
    schema: z
      .object({
        name: reqStr(2, 120, "Name"), key: keySlug, description: optStr(400),
        page_scope: z.enum(["home", "category", "article", "newsletter", "any"]).default("any"),
        is_active: bool(false), desktop_size: optStr(20), tablet_size: optStr(20), mobile_size: optStr(20),
        allowed_types: z.array(z.enum(["image", "html", "native", "sponsored_card", "promo_banner", "adsense"])).min(1, "Pick at least one type"),
        rotation: z.enum(["weighted", "random", "priority"]).default("weighted"), max_ads: int(1, 1, 6), priority: int(0, -1000, 1000),
        start_at: optDate, end_at: optDate, target_categories: uuidArray,
        target_paths: strArray(30, 200).refine((a) => a.every((p) => p.startsWith("/")), "Paths must start with /"),
      })
      .refine(windowCheck, { message: "End must be after start", path: ["end_at"] }),
  },
  sponsored_content: {
    table: "sponsored_content", label: "sponsorship", permission: "sponsored.manage", listPath: "/admin/sponsored", titleField: "sponsor_name",
    revalidate: ["/", "/articles/[slug]", "/explore"],
    schema: z
      .object({
        article_id: z.uuid("Choose an article"), sponsor_name: reqStr(2, 120, "Sponsor name"),
        sponsor_type: z.enum(["sponsored", "brand_collaboration", "product_promotion", "paid_review", "affiliate"]).default("sponsored"),
        advertiser_id: optUuid, campaign_id: optUuid, sponsor_url: optUrl, sponsor_logo_url: optImage,
        disclosure_text: reqStr(10, 600, "Disclosure text"), disclosure_position: z.enum(["top", "bottom", "both"]).default("top"),
        link_rel: z.enum(["sponsored nofollow", "sponsored", "nofollow"]).default("sponsored nofollow"), start_at: optDate, end_at: optDate,
      })
      .refine(windowCheck, { message: "End must be after start", path: ["end_at"] }),
  },
};
