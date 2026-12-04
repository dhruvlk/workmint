import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import { MotionProvider } from "@/components/site/motion-provider";
import { themeInitScript } from "@/components/site/theme-switcher";
import { getSeoSettings, getSiteSettings } from "@/lib/data/public";
import { DEFAULT_OG_IMAGE, absoluteUrl, defaultOgImagePath, siteUrl } from "@/lib/seo";
import "./globals.css";

const ui = localFont({
  src: "../fonts/inter-latin-wght-normal.woff2",
  variable: "--font-ui",
  display: "swap",
  weight: "100 900",
});
const display = localFont({
  src: [
    { path: "../fonts/instrument-serif-latin-400-normal.woff2", style: "normal", weight: "400" },
    { path: "../fonts/instrument-serif-latin-400-italic.woff2", style: "italic", weight: "400" },
  ],
  variable: "--font-display-face",
  display: "swap",
});
const editorial = localFont({
  src: [
    { path: "../fonts/newsreader-latin-opsz-normal.woff2", style: "normal" },
    { path: "../fonts/newsreader-latin-opsz-italic.woff2", style: "italic" },
  ],
  variable: "--font-editorial",
  display: "swap",
  weight: "200 800",
});
const code = localFont({
  src: "../fonts/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-code",
  display: "swap",
  weight: "100 800",
  preload: false,
});


export async function generateMetadata(): Promise<Metadata> {
  const [seo, settings] = await Promise.all([getSeoSettings(), getSiteSettings()]);
  const base = siteUrl(seo);
  return {
    metadataBase: new URL(base),
    title: { default: seo.home_seo_title || seo.site_title, template: seo.title_template || `%s · ${seo.site_title}` },
    description: seo.site_description || settings.general.description,
    keywords: seo.default_keywords,
    applicationName: seo.site_title,
    authors: [{ name: seo.organization_name }],
    creator: seo.organization_name,
    publisher: seo.organization_name,
    formatDetection: { email: false, telephone: false, address: false },
    robots: seo.index_site ? { index: true, follow: true } : { index: false, follow: false },
    alternates: { types: { "application/rss+xml": `${base}/feed.xml` } },
    openGraph: {
      siteName: seo.site_title,
      type: "website",
      locale: "en_US",
      images: [{ url: absoluteUrl(defaultOgImagePath(seo), seo), width: 1200, height: 630, alt: DEFAULT_OG_IMAGE.alt }],
    },
    twitter: {
      card: "summary_large_image",
      images: [{ url: absoluteUrl(defaultOgImagePath(seo), seo), alt: DEFAULT_OG_IMAGE.alt }],
      ...(seo.twitter_handle ? { site: seo.twitter_handle } : {}),
    },
    verification: {
      ...(seo.google_verification ? { google: seo.google_verification } : {}),
      ...(seo.bing_verification ? { other: { "msvalidate.01": seo.bing_verification } } : {}),
    },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#102D40" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ui.variable} ${display.variable} ${editorial.variable} ${code.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-brand-strong focus:px-4 focus:py-2 focus:text-white">
          Skip to content
        </a>
        <MotionProvider>{children}</MotionProvider>
        <Toaster position="bottom-right" toastOptions={{ className: "!rounded-xl !border-border !bg-bg-elevated !text-ink" }} />
      </body>
    </html>
  );
}
