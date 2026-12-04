import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Mail, MapPin, Phone } from "lucide-react";
import { getPage, getSeoSettings, getSiteSettings } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { CmsPageView } from "@/components/site/cms-page";
import { ContactForm } from "@/components/site/public-forms";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const [page, seo] = await Promise.all([getPage("contact"), getSeoSettings()]);
  return pageMetadata({ title: page?.seo_title || "Contact us", description: page?.meta_description || page?.summary, path: "/contact", seo });
}

export default async function ContactPage() {
  const [page, settings] = await Promise.all([getPage("contact"), getSiteSettings()]);
  if (!page) notFound();
  const g = settings.general;
  return (
    <CmsPageView page={page} eyebrow="Say hello" aside={<ContactForm />}>
      <ul className="mt-8 space-y-3 text-[15px]">
        {g.contact_email && <li className="flex items-center gap-3"><Mail className="size-4 text-brand" /><a className="text-ink hover:text-brand" href={`mailto:${g.contact_email}`}>{g.contact_email}</a></li>}
        {g.phone && <li className="flex items-center gap-3"><Phone className="size-4 text-brand" /><a className="text-ink hover:text-brand" href={`tel:${g.phone}`}>{g.phone}</a></li>}
        {g.address && <li className="flex items-center gap-3"><MapPin className="size-4 text-brand" /><span className="text-ink">{g.address}</span></li>}
      </ul>
    </CmsPageView>
  );
}
