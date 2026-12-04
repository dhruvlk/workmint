import type { Metadata } from "next";
import { publicEnv } from "@/lib/env";
import type { Article, Author, SeoSettings } from "@/lib/data/types";

/** Site-wide default social image (Open Graph + X/Twitter large card). 1200×630, in /public/og. */
export const DEFAULT_OG_IMAGE = {
  url: "/og/workmint-og-image.png",
  width: 1200,
  height: 630,
  alt: "Workmint: a modern blog and publishing platform. Learn Smart. Work Better.",
} as const;

/** The image to use when a page has none of its own: Admin → SEO default if set, otherwise the official file. */
export function defaultOgImagePath(seo?: Pick<SeoSettings, "default_og_image"> | null) {
  const custom = seo?.default_og_image?.trim();
  // "/opengraph-image" was the old generated image route, which no longer exists.
  return custom && custom !== "/opengraph-image" ? custom : DEFAULT_OG_IMAGE.url;
}

export function siteUrl(seo?: Pick<SeoSettings, "canonical_base_url"> | null) {
  return (seo?.canonical_base_url || publicEnv.siteUrl).replace(/\/$/, "");
}

export function absoluteUrl(path: string, seo?: Pick<SeoSettings, "canonical_base_url"> | null) {
  if (/^https?:\/\//.test(path)) return path;
  return `${siteUrl(seo)}${path.startsWith("/") ? path : `/${path}`}`;
}

interface PageMetaInput {
  title: string;
  description?: string | null;
  path: string;
  image?: string | null;
  noindex?: boolean;
  type?: "website" | "article" | "profile";
  seo: SeoSettings;
  absoluteTitle?: boolean;
}

/** Standard metadata for any public page. */
export function pageMetadata({ title, description, path, image, noindex, type = "website", seo, absoluteTitle }: PageMetaInput): Metadata {
  const desc = description || seo.site_description;
  const url = absoluteUrl(path, seo);
  const imagePath = image || defaultOgImagePath(seo);
  const ogImage = absoluteUrl(imagePath, seo);
  const ogAlt = imagePath === DEFAULT_OG_IMAGE.url ? DEFAULT_OG_IMAGE.alt : title;
  // Only declare 1200×630 for images we know are that size (the default file and the generated /og/* images).
  const knownSize = imagePath === DEFAULT_OG_IMAGE.url || imagePath.startsWith("/og/");
  const index = seo.index_site && !noindex;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description: desc,
    alternates: { canonical: url },
    robots: { index, follow: index, googleBot: { index, follow: index, "max-image-preview": "large" } },
    openGraph: {
      type,
      url,
      title,
      description: desc,
      siteName: seo.site_title,
      images: [{ url: ogImage, alt: ogAlt, ...(knownSize ? { width: 1200, height: 630 } : {}) }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      ...(seo.twitter_handle ? { site: seo.twitter_handle } : {}),
      images: [{ url: ogImage, alt: ogAlt }],
    },
  };
}

// ---------------------------------------------------------------------------
// JSON-LD
// ---------------------------------------------------------------------------
export function organizationJsonLd(seo: SeoSettings, social: string[]) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: seo.organization_name,
    url: siteUrl(seo),
    logo: absoluteUrl(seo.organization_logo || "/brand/workmint-icon.png", seo),
    sameAs: social.filter(Boolean),
  };
}

export function websiteJsonLd(seo: SeoSettings) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: seo.site_title,
    url: siteUrl(seo),
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${siteUrl(seo)}/search?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[], seo: SeoSettings) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.path, seo),
    })),
  };
}

export function articleJsonLd(a: Article, seo: SeoSettings) {
  const url = a.canonical_url || absoluteUrl(`/articles/${a.slug}`, seo);
  const image = a.og_image_url || `/og/article/${a.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": a.schema_type || "BlogPosting",
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    headline: (a.seo_title || a.title).slice(0, 110),
    description: a.meta_description || a.excerpt || undefined,
    image: [absoluteUrl(image, seo)],
    datePublished: a.published_at,
    dateModified: a.updated_at,
    wordCount: a.word_count,
    keywords: [a.focus_keyword, ...(a.secondary_keywords ?? []), ...a.tags.map((t) => t.name)].filter(Boolean).join(", ") || undefined,
    articleSection: a.category?.name,
    author: a.author
      ? { "@type": "Person", name: a.author.name, url: absoluteUrl(`/authors/${a.author.slug}`, seo) }
      : { "@type": "Organization", name: seo.organization_name },
    publisher: {
      "@type": "Organization",
      name: seo.organization_name,
      logo: { "@type": "ImageObject", url: absoluteUrl(seo.organization_logo || "/brand/workmint-icon.png", seo) },
    },
    ...(a.sponsorship ? { sponsor: { "@type": "Organization", name: a.sponsorship.sponsor_name } } : {}),
    ...(a.schema_extra && typeof a.schema_extra === "object" ? a.schema_extra : {}),
  };
}

export function personJsonLd(author: Author, seo: SeoSettings) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: author.name,
    jobTitle: author.designation || undefined,
    description: author.bio || undefined,
    image: author.avatar_url ? absoluteUrl(author.avatar_url, seo) : undefined,
    url: absoluteUrl(`/authors/${author.slug}`, seo),
    sameAs: Object.values(author.social_links ?? {}).filter((v) => typeof v === "string" && v.startsWith("http")),
  };
}

/** Serialise JSON-LD safely inside a <script> tag. */
export function jsonLdString(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
