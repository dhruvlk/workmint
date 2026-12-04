import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPage, getSeoSettings } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { CmsPageView } from "@/components/site/cms-page";
import { ContactForm } from "@/components/site/public-forms";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const [page, seo] = await Promise.all([getPage("write-for-us"), getSeoSettings()]);
  return pageMetadata({ title: page?.seo_title || "Write for us", description: page?.meta_description || page?.summary, path: "/write-for-us", seo });
}

export default async function WriteForUsPage() {
  const page = await getPage("write-for-us");
  if (!page) notFound();
  return <CmsPageView page={page} eyebrow="Contributors" aside={<ContactForm kind="pitch" />} />;
}
