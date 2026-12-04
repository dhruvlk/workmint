import Link from "next/link";
import { Rss } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { NewsletterForm } from "@/components/site/newsletter-form";
import { CookieSettingsButton } from "@/components/site/consent";
import { getNavigation, getSiteSettings } from "@/lib/data/public";

const SOCIAL_LABELS: Record<string, string> = {
  x: "X", linkedin: "LinkedIn", instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", threads: "Threads",
};

export async function SiteFooter() {
  const [nav, settings] = await Promise.all([getNavigation(), getSiteSettings()]);
  const social = Object.entries(settings.social).filter(([, v]) => Boolean(v));
  const groups: [string, string][] = [
    ["footer_explore", "Read"],
    ["footer_company", "Workmint"],
    ["footer_legal", "Legal"],
  ];
  const year = new Date().getFullYear();

  return (
    <footer className="chrome-hide surface-navy">
      <div className="container-page py-14 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Logo siteName={settings.general.site_name} tone="inverse" imgClassName="h-11 sm:h-12" />
            <p className="mt-4 max-w-sm font-serif text-[1.0625rem] leading-relaxed text-muted">{settings.footer.about}</p>
            <div className="mt-8 max-w-md">
              <p className="text-[14px] font-medium text-ink">Good reads, delivered.</p>
              <p className="mt-1 text-[13px] text-muted">{settings.newsletter.description}</p>
              <div className="mt-4">
                <NewsletterForm compact source="footer" consentText={settings.newsletter.consent_text} />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-6 lg:col-start-7">
            {groups.map(([key, title]) => (
              <div key={key}>
                <h2 className="kicker text-muted">{title}</h2>
                <ul className="mt-4 space-y-2.5">
                  {(nav[key] ?? []).map((item) => (
                    <li key={item.id}>
                      <Link href={item.href} className="link-underline text-[14px] text-ink-soft hover:text-ink">{item.label}</Link>
                    </li>
                  ))}
                  {key === "footer_legal" && <li><CookieSettingsButton /></li>}
                </ul>
              </div>
            ))}
            {social.length > 0 && (
              <div className="col-span-2 sm:col-span-3">
                <h2 className="kicker text-muted">Follow</h2>
                <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2" aria-label="Social media">
                  {social.map(([key, url]) => (
                    <li key={key}>
                      <a href={url} target="_blank" rel="noopener noreferrer me" className="link-underline text-[14px] text-ink-soft hover:text-ink">
                        {SOCIAL_LABELS[key] ?? key}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="container-page flex flex-col items-start justify-between gap-3 py-5 text-[13px] text-muted sm:flex-row sm:items-center">
          <p>© {year} {settings.footer.copyright}. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <a href="/feed.xml" className="inline-flex items-center gap-1.5 hover:text-ink"><Rss className="size-3.5" /> RSS</a>
            <Link href="/sitemap" className="hover:text-ink">Sitemap</Link>
            <Link href="/advertise" className="hover:text-ink">Advertise</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
