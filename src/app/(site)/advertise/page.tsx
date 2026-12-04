import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LayoutTemplate } from "lucide-react";
import { getPage, getPlacementInventory, getSeoSettings, getSiteSettings } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { CmsPageView } from "@/components/site/cms-page";
import { InquiryForm } from "@/components/site/public-forms";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const [page, seo] = await Promise.all([getPage("advertise"), getSeoSettings()]);
  return pageMetadata({ title: page?.seo_title || "Advertise with us", description: page?.meta_description || page?.summary, path: "/advertise", seo });
}

const scopeLabel: Record<string, string> = { home: "Homepage", category: "Category pages", article: "Article pages", newsletter: "Newsletter", any: "Site-wide" };

export default async function AdvertisePage() {
  const [page, placements, settings] = await Promise.all([getPage("advertise"), getPlacementInventory(), getSiteSettings()]);
  if (!page) notFound();
  return (
    <CmsPageView page={page} eyebrow="Partnerships" aside={<div className="lg:sticky lg:top-24"><InquiryForm /></div>}>
      {placements.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-[1.55rem] text-ink">Available placements</h2>
          <p className="mt-2 text-[15px] text-muted">Our inventory is deliberately limited. Sizes shown are desktop / mobile.</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {placements.map((p) => (
              <li key={p.key} className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4 transition-colors hover:border-border-strong">
                <div className="flex items-start gap-3">
                  <LayoutTemplate className="mt-0.5 size-4 shrink-0 text-brand" />
                  <div>
                    <p className="text-sm font-semibold text-ink">{p.name}</p>
                    <p className="text-[12px] uppercase tracking-[0.1em] text-subtle">{scopeLabel[p.page_scope] ?? p.page_scope}{p.desktop_size ? ` · ${p.desktop_size}` : ""}{p.mobile_size ? ` / ${p.mobile_size}` : ""}</p>
                    {p.description && <p className="mt-1 text-[13px] text-muted">{p.description}</p>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {settings.general.advertising_email && (
        <p className="mt-8 text-[15px] text-muted">Prefer email? Write to <a className="text-brand underline" href={`mailto:${settings.general.advertising_email}`}>{settings.general.advertising_email}</a>.</p>
      )}
    </CmsPageView>
  );
}
