/** Serializable form-field definitions shared by server pages and the client EntityForm. */
export type FieldType =
  | "text" | "textarea" | "slug" | "number" | "select" | "switch" | "datetime" | "date" | "image" | "color"
  | "url" | "email" | "tags" | "richtext" | "multiselect" | "keyvalue" | "html";

export interface Option { value: string; label: string }

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  hint?: string;
  placeholder?: string;
  required?: boolean;
  options?: Option[];
  /** For slug fields: the field to derive from. */
  slugFrom?: string;
  /** For keyvalue fields: the allowed keys. */
  keys?: string[];
  span?: 1 | 2;
  section?: string;
  min?: number;
  max?: number;
  rows?: number;
}

export type EntityKey =
  | "categories" | "tags" | "authors" | "navigation_items" | "pages" | "advertisers" | "ad_campaigns"
  | "advertisements" | "ad_placements" | "sponsored_content";

const AD_TYPES: Option[] = [
  { value: "image", label: "Image banner" },
  { value: "html", label: "HTML (sanitized)" },
  { value: "native", label: "Native ad" },
  { value: "sponsored_card", label: "Sponsored article card" },
  { value: "promo_banner", label: "Promotional banner (text)" },
  { value: "adsense", label: "Google AdSense unit" },
];
export const AD_TYPE_OPTIONS = AD_TYPES;

export const FIELDS: Record<EntityKey, FieldDef[]> = {
  categories: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "slug", label: "Slug", type: "slug", slugFrom: "name", required: true, hint: "Used in the URL: /category/your-slug" },
    { name: "description", label: "Description", type: "textarea", span: 2, rows: 3 },
    { name: "parent_id", label: "Parent category", type: "select", options: [] },
    { name: "sort_order", label: "Sort order", type: "number", hint: "Lower numbers appear first" },
    { name: "accent_color", label: "Accent colour", type: "color" },
    { name: "status", label: "Status", type: "select", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] },
    { name: "image_url", label: "Cover image", type: "image", span: 2 },
    { name: "seo_title", label: "SEO title", type: "text", section: "SEO", span: 2, max: 70 },
    { name: "seo_description", label: "SEO description", type: "textarea", section: "SEO", span: 2, rows: 2, max: 170 },
  ],
  tags: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "slug", label: "Slug", type: "slug", slugFrom: "name", required: true },
    { name: "description", label: "Description", type: "textarea", span: 2, rows: 2 },
  ],
  authors: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "slug", label: "Slug", type: "slug", slugFrom: "name", required: true },
    { name: "designation", label: "Designation", type: "text", placeholder: "Senior Editor" },
    { name: "email", label: "Email", type: "email", hint: "Private — never shown publicly" },
    { name: "bio", label: "Bio", type: "textarea", span: 2, rows: 4 },
    { name: "avatar_url", label: "Profile photo", type: "image", span: 2 },
    { name: "social_links", label: "Social links", type: "keyvalue", keys: ["website", "x", "linkedin", "instagram", "github"], span: 2 },
    { name: "profile_id", label: "Linked staff account", type: "select", options: [], hint: "Lets an Author-role user edit their own profile and articles" },
    { name: "status", label: "Status", type: "select", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] },
    { name: "is_featured", label: "Feature on homepage", type: "switch" },
  ],
  navigation_items: [
    { name: "label", label: "Label", type: "text", required: true },
    { name: "href", label: "Link", type: "text", required: true, placeholder: "/explore or https://…" },
    { name: "location", label: "Location", type: "select", options: [
      { value: "header", label: "Header" }, { value: "footer_explore", label: "Footer · Explore" },
      { value: "footer_company", label: "Footer · Company" }, { value: "footer_legal", label: "Footer · Legal" },
    ] },
    { name: "sort_order", label: "Sort order", type: "number" },
    { name: "is_active", label: "Visible", type: "switch" },
    { name: "open_in_new_tab", label: "Open in new tab", type: "switch" },
  ],
  pages: [
    { name: "title", label: "Title", type: "text", required: true },
    { name: "slug", label: "Slug", type: "slug", slugFrom: "title", required: true },
    { name: "summary", label: "Summary", type: "textarea", span: 2, rows: 2 },
    { name: "content_html", label: "Content", type: "richtext", span: 2 },
    { name: "status", label: "Status", type: "select", options: [{ value: "published", label: "Published" }, { value: "draft", label: "Draft" }] },
    { name: "show_in_sitemap", label: "Include in sitemap", type: "switch" },
    { name: "seo_title", label: "SEO title", type: "text", section: "SEO", max: 70 },
    { name: "meta_description", label: "Meta description", type: "textarea", section: "SEO", rows: 2, max: 170 },
    { name: "robots_index", label: "Allow search engines to index", type: "switch", section: "SEO" },
  ],
  advertisers: [
    { name: "company_name", label: "Company name", type: "text", required: true },
    { name: "status", label: "Status", type: "select", options: [
      { value: "lead", label: "Lead" }, { value: "active", label: "Active" }, { value: "paused", label: "Paused" }, { value: "inactive", label: "Inactive" },
    ] },
    { name: "contact_person", label: "Contact person", type: "text" },
    { name: "email", label: "Email", type: "email" },
    { name: "phone", label: "Phone", type: "text" },
    { name: "website", label: "Website", type: "url" },
    { name: "industry", label: "Industry", type: "text" },
    { name: "logo_url", label: "Brand logo", type: "image" },
    { name: "contract_start", label: "Contract start", type: "date", section: "Contract" },
    { name: "contract_end", label: "Contract end", type: "date", section: "Contract" },
    { name: "contract_details", label: "Contract details", type: "textarea", section: "Contract", span: 2, rows: 3 },
    { name: "notes", label: "Internal notes", type: "textarea", span: 2, rows: 4 },
  ],
  ad_campaigns: [
    { name: "name", label: "Campaign name", type: "text", required: true },
    { name: "advertiser_id", label: "Advertiser", type: "select", options: [] },
    { name: "status", label: "Status", type: "select", options: [
      { value: "draft", label: "Draft" }, { value: "active", label: "Active" }, { value: "paused", label: "Paused" },
      { value: "completed", label: "Completed" }, { value: "archived", label: "Archived" },
    ] },
    { name: "pricing_model", label: "Pricing model", type: "select", options: [{ value: "flat", label: "Flat fee" }, { value: "cpm", label: "CPM" }, { value: "cpc", label: "CPC" }] },
    { name: "budget", label: "Budget", type: "number", min: 0 },
    { name: "currency", label: "Currency", type: "text", placeholder: "USD" },
    { name: "impressions_target", label: "Impressions target", type: "number", min: 0 },
    { name: "clicks_target", label: "Clicks target", type: "number", min: 0 },
    { name: "start_at", label: "Starts", type: "datetime" },
    { name: "end_at", label: "Ends", type: "datetime" },
    { name: "notes", label: "Notes", type: "textarea", span: 2, rows: 3 },
  ],
  advertisements: [
    { name: "name", label: "Creative name", type: "text", required: true },
    { name: "ad_type", label: "Ad type", type: "select", options: AD_TYPES },
    { name: "placement_ids", label: "Assigned placements", type: "multiselect", options: [], span: 2 },
    { name: "destination_url", label: "Destination URL", type: "url", span: 2, hint: "Clicks are tracked and redirected here with rel=\"sponsored nofollow\"" },
    { name: "image_url", label: "Image (desktop)", type: "image" },
    { name: "mobile_image_url", label: "Image (mobile, optional)", type: "image" },
    { name: "alt_text", label: "Image alt text", type: "text", span: 2 },
    { name: "headline", label: "Headline", type: "text", hint: "Native, sponsored card and promo banner ads" },
    { name: "cta_label", label: "Call-to-action label", type: "text", placeholder: "Learn more" },
    { name: "body", label: "Body text", type: "textarea", span: 2, rows: 2 },
    { name: "sponsor_label", label: "Sponsor label override", type: "text" },
    { name: "html_code", label: "HTML code", type: "html", span: 2, hint: "Scripts, iframes, styles and event handlers are stripped on save." },
    { name: "adsense_slot", label: "AdSense slot ID", type: "text", hint: "Requires the AdSense client ID in SEO & marketing" },
    { name: "weight", label: "Rotation weight (1–100)", type: "number", min: 1, max: 100 },
    { name: "start_at", label: "Starts", type: "datetime" },
    { name: "end_at", label: "Ends", type: "datetime" },
    { name: "is_active", label: "Active", type: "switch" },
  ],
  ad_placements: [
    { name: "name", label: "Placement name", type: "text", required: true },
    { name: "key", label: "Placement key", type: "slug", required: true, hint: "Used in code — lowercase letters, numbers and underscores" },
    { name: "description", label: "Description", type: "textarea", span: 2, rows: 2 },
    { name: "page_scope", label: "Page", type: "select", options: [
      { value: "home", label: "Homepage" }, { value: "category", label: "Category pages" }, { value: "article", label: "Article pages" },
      { value: "newsletter", label: "Newsletter" }, { value: "any", label: "Site-wide" },
    ] },
    { name: "is_active", label: "Active", type: "switch" },
    { name: "desktop_size", label: "Desktop size", type: "text", placeholder: "728x90" },
    { name: "tablet_size", label: "Tablet size", type: "text", placeholder: "728x90" },
    { name: "mobile_size", label: "Mobile size", type: "text", placeholder: "320x100" },
    { name: "allowed_types", label: "Allowed ad types", type: "multiselect", options: AD_TYPES, span: 2 },
    { name: "rotation", label: "Rotation", type: "select", options: [
      { value: "weighted", label: "Weighted random" }, { value: "random", label: "Even random" }, { value: "priority", label: "Highest weight first" },
    ] },
    { name: "max_ads", label: "Ads shown at once", type: "number", min: 1, max: 6 },
    { name: "priority", label: "Priority", type: "number" },
    { name: "start_at", label: "Active from", type: "datetime" },
    { name: "end_at", label: "Active until", type: "datetime" },
    { name: "target_categories", label: "Only on these categories", type: "multiselect", options: [], span: 2, hint: "Leave empty for all" },
    { name: "target_paths", label: "Only on these paths", type: "tags", span: 2, hint: "e.g. /articles/* — leave empty for all" },
  ],
  sponsored_content: [
    { name: "article_id", label: "Article", type: "select", options: [], required: true, span: 2 },
    { name: "sponsor_name", label: "Sponsor name", type: "text", required: true },
    { name: "sponsor_type", label: "Type", type: "select", options: [
      { value: "sponsored", label: "Sponsored article" }, { value: "brand_collaboration", label: "Brand collaboration" },
      { value: "product_promotion", label: "Product promotion" }, { value: "paid_review", label: "Paid review" }, { value: "affiliate", label: "Affiliate content" },
    ] },
    { name: "advertiser_id", label: "Advertiser", type: "select", options: [] },
    { name: "campaign_id", label: "Campaign", type: "select", options: [] },
    { name: "sponsor_url", label: "Sponsor URL", type: "url" },
    { name: "sponsor_logo_url", label: "Sponsor logo", type: "image" },
    { name: "disclosure_text", label: "Disclosure text", type: "textarea", span: 2, rows: 3, required: true, hint: "Use {sponsor} to insert the sponsor name. Shown prominently on the article." },
    { name: "disclosure_position", label: "Disclosure position", type: "select", options: [{ value: "top", label: "Top" }, { value: "bottom", label: "Bottom" }, { value: "both", label: "Top and bottom" }] },
    { name: "link_rel", label: "Outbound link rel", type: "select", options: [
      { value: "sponsored nofollow", label: "sponsored nofollow (recommended)" }, { value: "sponsored", label: "sponsored" }, { value: "nofollow", label: "nofollow" },
    ] },
    { name: "start_at", label: "Sponsorship starts", type: "datetime" },
    { name: "end_at", label: "Sponsorship ends", type: "datetime" },
  ],
};

/** Returns field defs with dynamic select/multiselect options injected. */
export function withOptions(fields: FieldDef[], options: Record<string, Option[]>): FieldDef[] {
  return fields.map((f) => (options[f.name] ? { ...f, options: options[f.name] } : f));
}

/** Pick only the given keys from a DB row as the form's initial values. */
export function pickInitial(fields: FieldDef[], row: Record<string, unknown> | null, defaults: Record<string, unknown> = {}) {
  const out: Record<string, unknown> = { ...defaults };
  for (const f of fields) if (row && f.name in row) out[f.name] = row[f.name];
  return out;
}
