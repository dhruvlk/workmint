/**
 * Centralised environment access.  Public values are safe for the browser;
 * everything else must only be imported from server code.
 */
/**
 * Public site origin used for canonicals, sitemaps, emails and social-image URLs.
 * Order: NEXT_PUBLIC_SITE_URL → Vercel's production domain (when the configured value is a localhost
 * address on a production deployment, or missing) → http://localhost:3000 for local development.
 * (Admin → SEO "Canonical base URL" still takes priority wherever a page has SEO settings.)
 */
function resolveSiteUrl() {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim();
  const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const vercelProd = vercelDomain ? `https://${vercelDomain}` : "";
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(configured);
  const url = configured && !(isLocal && process.env.VERCEL_ENV === "production" && vercelProd) ? configured : vercelProd || configured || "http://localhost:3000";
  return url.replace(/\/$/, "");
}

export const publicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseKey:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  siteUrl: resolveSiteUrl(),
};

export const isSupabaseConfigured = Boolean(publicEnv.supabaseUrl && publicEnv.supabaseKey);
