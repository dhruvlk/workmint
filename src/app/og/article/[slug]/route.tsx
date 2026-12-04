import { ImageResponse } from "next/og";
import { getArticleBySlug, getSiteSettings } from "@/lib/data/public";
import { OG, OgLogo, ogFonts, ogLogo } from "@/lib/og/brand";

const size = { width: 1200, height: 630 };
export const revalidate = 3600;

/** Stable, cacheable 1200×630 social image for an article: /og/article/<slug> */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [a, settings, fonts, logo] = await Promise.all([getArticleBySlug(slug), getSiteSettings(), ogFonts(), ogLogo()]);
  const title = a?.og_title || a?.title || settings.general.site_name;
  const category = a?.sponsorship ? settings.sponsored.label : a?.category?.name ?? settings.general.site_name;
  const author = a?.author?.name;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: OG.white, padding: "64px 80px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <OgLogo src={logo} />
          </div>
          <div style={{ fontSize: 18, letterSpacing: 4, textTransform: "uppercase", color: OG.navy, display: "flex" }}>{category}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", borderTop: `2px solid ${OG.aqua}`, paddingTop: 34 }}>
          <div style={{ fontFamily: "Instrument Serif", fontSize: title.length > 80 ? 58 : title.length > 50 ? 70 : 82, lineHeight: 1.04, color: OG.navy, display: "flex" }}>{title}</div>
          <div style={{ display: "flex", gap: 14, fontSize: 24, color: OG.navy, opacity: 0.72, marginTop: 30 }}>
            {author ? <span>By {author}</span> : <span>{settings.general.tagline}</span>}
            {a?.reading_time ? <span>· {a.reading_time} min read</span> : null}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
