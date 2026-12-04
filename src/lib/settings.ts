import { z } from "zod";

const url = z.union([z.literal(""), z.string().trim().url().max(500)]);
const text = (max: number) => z.string().trim().max(max);

export const settingsSchemas = {
  general: z.object({
    site_name: text(80).min(1),
    tagline: text(160),
    description: text(400),
    contact_email: z.union([z.literal(""), z.string().trim().email()]),
    advertising_email: z.union([z.literal(""), z.string().trim().email()]),
    phone: text(40),
    address: text(300),
  }),
  hero: z.object({
    eyebrow: text(80),
    headline: text(160).min(3),
    subheading: text(400),
    primary_cta_label: text(40),
    primary_cta_href: text(300),
    secondary_cta_label: text(40),
    secondary_cta_href: text(300),
    /** Kept under its original key: now toggles the hero photograph. */
    show_3d: z.boolean(),
    image_url: text(600),
    image_alt: text(200),
    image_caption: text(200),
  }),
  homepage: z.object({
    sections: z
      .array(z.object({ key: z.string(), title: text(80), enabled: z.boolean() }))
      .max(20),
  }),
  social: z.object({
    x: url, linkedin: url, instagram: url, facebook: url, youtube: url, threads: url,
  }),
  footer: z.object({ about: text(500), copyright: text(120) }),
  comments: z.object({
    enabled: z.boolean(),
    moderation: z.enum(["manual", "auto_approve"]),
    blocked_words: z.array(text(60)).max(200),
    max_links: z.number().int().min(0).max(20),
  }),
  newsletter: z.object({
    enabled: z.boolean(),
    double_opt_in: z.boolean(),
    from_name: text(80),
    from_email: z.union([z.literal(""), z.string().trim().email()]),
    reply_to: z.union([z.literal(""), z.string().trim().email()]),
    welcome_enabled: z.boolean(),
    headline: text(120),
    description: text(400),
    consent_text: text(300),
  }),
  sponsored: z.object({
    default_disclosure: text(500).min(10),
    label: text(40).min(2),
    default_position: z.enum(["top", "bottom", "both"]),
  }),
  integrations: z.object({
    ga4_measurement_id: z.union([z.literal(""), z.string().regex(/^G-[A-Z0-9]{4,20}$/, "Format: G-XXXXXXX")]),
    gtm_container_id: z.union([z.literal(""), z.string().regex(/^GTM-[A-Z0-9]{4,12}$/, "Format: GTM-XXXXXX")]),
    google_ads_id: z.union([z.literal(""), z.string().regex(/^AW-\d{6,14}$/, "Format: AW-123456789")]),
    google_ads_conversion_label: z.union([z.literal(""), z.string().regex(/^[A-Za-z0-9_-]{4,40}$/)]),
    meta_pixel_id: z.union([z.literal(""), z.string().regex(/^\d{8,20}$/, "Numeric pixel id")]),
    clarity_project_id: z.union([z.literal(""), z.string().regex(/^[a-z0-9]{6,16}$/, "Lowercase alphanumeric id")]),
    adsense_client_id: z.union([z.literal(""), z.string().regex(/^ca-pub-\d{10,20}$/, "Format: ca-pub-1234567890")]),
    consent_required: z.boolean(),
  }),
} as const;

export type SettingsKey = keyof typeof settingsSchemas;
export type SiteSettings = { [K in SettingsKey]: z.infer<(typeof settingsSchemas)[K]> };

export const defaultSettings: SiteSettings = {
  general: {
    site_name: "Workmint",
    tagline: "Ideas that work. Writing that lasts.",
    description:
      "Workmint is an independent publication of considered, well-researched writing on technology, business, money, health and the craft of doing good work.",
    contact_email: "",
    advertising_email: "",
    phone: "",
    address: "",
  },
  hero: {
    eyebrow: "An independent publication",
    headline: "Stories, Ideas & Perspectives Worth Exploring.",
    subheading:
      "Thoughtful essays, practical guides and considered analysis on technology, business, money and modern life — written to be read slowly and used well.",
    primary_cta_label: "Explore articles",
    primary_cta_href: "/explore",
    secondary_cta_label: "Browse topics",
    secondary_cta_href: "/categories",
    show_3d: true,
    image_url: "/demo/hero-editorial.webp",
    image_alt: "A reading desk by a window with an open magazine, a navy book and a cup of coffee",
    image_caption: "",
  },
  homepage: {
    sections: [
      { key: "featured", title: "Featured stories", enabled: true },
      { key: "latest", title: "Latest articles", enabled: true },
      { key: "trending", title: "Trending", enabled: true },
      { key: "categories", title: "Explore by topic", enabled: true },
      { key: "editors_picks", title: "Editor's picks", enabled: true },
      { key: "authors", title: "Our writers", enabled: true },
      { key: "newsletter", title: "Newsletter", enabled: true },
      { key: "most_read", title: "Most read", enabled: true },
      { key: "sponsored", title: "From our partners", enabled: true },
      { key: "highlights", title: "In brief", enabled: false },
    ],
  },
  social: { x: "", linkedin: "", instagram: "", facebook: "", youtube: "", threads: "" },
  footer: {
    about: "Workmint publishes thoughtful, practical writing for curious professionals.",
    copyright: "Workmint Media",
  },
  comments: { enabled: true, moderation: "manual", blocked_words: [], max_links: 2 },
  newsletter: {
    enabled: true,
    double_opt_in: true,
    from_name: "Workmint",
    from_email: "",
    reply_to: "",
    welcome_enabled: true,
    headline: "Good reads, delivered.",
    description: "One thoughtful email every week with our best new writing.",
    consent_text: "I agree to receive the Workmint newsletter. I can unsubscribe at any time.",
  },
  sponsored: {
    default_disclosure:
      "This article is sponsored content produced in partnership with {sponsor}. Workmint retains full editorial control over what we publish.",
    label: "Sponsored",
    default_position: "top",
  },
  integrations: {
    ga4_measurement_id: "",
    gtm_container_id: "",
    google_ads_id: "",
    google_ads_conversion_label: "",
    meta_pixel_id: "",
    clarity_project_id: "",
    adsense_client_id: "",
    consent_required: true,
  },
};

/** Merge stored JSON over defaults, dropping anything that fails validation. */
export function parseSettings(rows: { key: string; value: unknown }[] | null | undefined): SiteSettings {
  const out = structuredClone(defaultSettings) as SiteSettings;
  for (const row of rows ?? []) {
    const key = row.key as SettingsKey;
    if (!(key in settingsSchemas)) continue;
    const merged = { ...(defaultSettings[key] as object), ...((row.value as object) ?? {}) };
    const parsed = settingsSchemas[key].safeParse(merged);
    if (parsed.success) (out as Record<string, unknown>)[key] = parsed.data;
  }
  return out;
}
