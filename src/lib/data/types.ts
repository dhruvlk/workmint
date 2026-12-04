export type ArticleStatus = "draft" | "scheduled" | "published" | "archived";

export interface CategoryRef { id: string; name: string; slug: string; accent_color?: string | null }
export interface AuthorRef { id: string; name: string; slug: string; avatar_url?: string | null; designation?: string | null }

export interface ArticleCard {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  cover_image_url: string | null;
  cover_image_alt: string | null;
  published_at: string | null;
  reading_time: number;
  view_count?: number;
  is_featured?: boolean;
  category: CategoryRef | null;
  author: AuthorRef | null;
  sponsored?: { sponsor_name: string; sponsor_type: string } | null;
}

export interface Article extends ArticleCard {
  subtitle: string | null;
  content_html: string;
  cover_image_caption: string | null;
  updated_at: string;
  created_at: string;
  word_count: number;
  allow_comments: boolean;
  show_toc: boolean;
  seo_title: string | null;
  meta_description: string | null;
  focus_keyword: string | null;
  secondary_keywords: string[];
  canonical_url: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  twitter_image_url: string | null;
  robots_index: boolean;
  robots_follow: boolean;
  schema_type: string;
  schema_extra: Record<string, unknown>;
  author: (AuthorRef & { bio?: string | null; social_links?: Record<string, string> }) | null;
  tags: { id: string; name: string; slug: string }[];
  sponsorship: Sponsorship | null;
}

export interface Sponsorship {
  sponsor_type: string;
  sponsor_name: string;
  sponsor_url: string | null;
  sponsor_logo_url: string | null;
  disclosure_text: string;
  disclosure_position: "top" | "bottom" | "both";
  link_rel: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  accent_color: string | null;
  seo_title: string | null;
  seo_description: string | null;
  parent_id: string | null;
  sort_order: number;
  article_count?: number;
}

export interface Author {
  id: string;
  name: string;
  slug: string;
  designation: string | null;
  bio: string | null;
  email?: string | null;
  avatar_url: string | null;
  social_links: Record<string, string>;
  is_featured: boolean;
}

export interface NavItem { id: string; label: string; href: string; location: string; open_in_new_tab: boolean; sort_order: number }

export interface SeoSettings {
  site_title: string;
  title_template: string;
  site_description: string;
  default_keywords: string[];
  default_og_image: string | null;
  canonical_base_url: string | null;
  home_seo_title: string | null;
  home_meta_description: string | null;
  twitter_handle: string | null;
  organization_name: string;
  organization_logo: string | null;
  google_verification: string | null;
  bing_verification: string | null;
  index_site: boolean;
}

export interface CmsPage {
  id: string; slug: string; title: string; summary: string | null; content_html: string;
  seo_title: string | null; meta_description: string | null; robots_index: boolean; updated_at: string;
}

export interface AdCreative {
  placement_key: string;
  placement_rotation: string;
  placement_max: number;
  placement_priority: number;
  desktop_size: string | null;
  tablet_size: string | null;
  mobile_size: string | null;
  ad_id: string;
  ad_type: "image" | "html" | "native" | "sponsored_card" | "promo_banner" | "adsense";
  image_url: string | null;
  mobile_image_url: string | null;
  alt_text: string | null;
  headline: string | null;
  body: string | null;
  cta_label: string | null;
  sponsor_label: string | null;
  has_destination: boolean;
  html_code: string | null;
  adsense_slot: string | null;
  weight: number;
  advertiser_name: string | null;
}

export interface PublicComment {
  id: string; article_id: string; parent_id: string | null; author_name: string;
  content: string; is_staff_reply: boolean; created_at: string;
}
