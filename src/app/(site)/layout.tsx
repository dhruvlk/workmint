import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { ConsentManager } from "@/components/site/consent";
import { PageViewTracker } from "@/components/site/page-view-tracker";
import { AdSlot } from "@/components/site/ad-slot";
import { getAds, getSiteSettings } from "@/lib/data/public";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, ads] = await Promise.all([getSiteSettings(), getAds(["custom_promo_banner"])]);
  const integrations = settings.integrations;
  return (
    <>
      <AdSlot ads={ads.custom_promo_banner} variant="banner" label={false} consentRequired={integrations.consent_required} />
      <SiteHeader />
      <main id="main" className="min-h-[60vh]">
        {children}
      </main>
      <SiteFooter />
      <ConsentManager integrations={integrations} />
      <PageViewTracker skipArticles />
    </>
  );
}
