import { z } from "zod";
import { slugify } from "@/lib/utils";

/** Optional form value. Marked `.optional()` so Zod 4 accepts a key the form never sent. */
const maybe = <T extends readonly [z.ZodType, ...z.ZodType[]]>(options: T) => z.union(options).optional();


const optText = (max: number) =>
  maybe([z.string(), z.null()]).transform((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null));
const optUrl = maybe([z.string(), z.null()])
  .transform((v) => (typeof v === "string" && v.trim() ? v.trim() : null))
  .refine((v) => v === null || /^(https?:\/\/|\/)\S+$/.test(v), "Enter a valid URL");
const optUuid = maybe([z.guid(), z.literal(""), z.null()]).transform((v) => v || null);

export const articleSchema = z.object({
  title: z.string().trim().min(3, "Give the article a title (3+ characters)").max(200),
  subtitle: optText(300),
  // Normalised rather than rejected: "My Post " → "my-post"; empty falls back to the title.
  slug: maybe([z.string(), z.null()]).transform((v) => slugify(v ?? "")),
  excerpt: optText(400),
  content_html: maybe([z.string(), z.null()]).transform((v) => v ?? "").pipe(z.string().max(1_500_000, "The article body is too long")),
  content_json: z.unknown().optional(),
  cover_image_url: optUrl,
  cover_image_alt: optText(300),
  cover_image_caption: optText(300),
  author_id: optUuid,
  category_id: optUuid,
  tag_ids: z.array(z.string()).max(30, "Use at most 30 tags").default([]).transform((ids) => ids.filter((t) => z.guid().safeParse(t).success)),
  new_tags: z.array(z.string()).default([]).transform((t) => t.map((x) => x.trim().slice(0, 60)).filter(Boolean)).pipe(z.array(z.string()).max(20, "Add at most 20 new tags at once")),
  is_featured: z.boolean().default(false),
  is_editors_pick: z.boolean().default(false),
  is_trending: z.boolean().default(false),
  allow_comments: z.boolean().default(true),
  show_toc: z.boolean().default(true),
  seo_title: optText(120),
  meta_description: optText(300),
  focus_keyword: optText(100),
  secondary_keywords: z.array(z.string()).default([]).transform((k) => k.map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 15)),
  canonical_url: optUrl.refine((v) => v === null || /^https?:\/\//.test(v), "Canonical URL must be absolute (https://…)"),
  og_title: optText(120),
  og_description: optText(300),
  og_image_url: optUrl,
  twitter_image_url: optUrl,
  robots_index: z.boolean().default(true),
  robots_follow: z.boolean().default(true),
  schema_type: z.enum(["Article", "BlogPosting", "NewsArticle", "TechArticle", "Review", "HowTo"]).default("BlogPosting"),
});
export type ArticlePayload = z.input<typeof articleSchema>;

export const FIELD_LABELS: Record<string, string> = {
  title: "Title", subtitle: "Subtitle", slug: "URL slug", excerpt: "Excerpt", content_html: "Article body",
  cover_image_url: "Cover image", cover_image_alt: "Cover alt text", cover_image_caption: "Cover caption",
  author_id: "Author", category_id: "Category", tag_ids: "Tags", new_tags: "Tags", seo_title: "SEO title",
  meta_description: "Meta description", focus_keyword: "Focus keyword", secondary_keywords: "Secondary keywords",
  canonical_url: "Canonical URL", og_title: "Social title", og_description: "Social description",
  og_image_url: "Social image", twitter_image_url: "X / Twitter image", schema_type: "Schema type",
};
