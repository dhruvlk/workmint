import type { Metadata } from "next";
import { SavedList } from "@/components/article/saved-list";
import { PageHeader } from "@/components/site/page-header";

export const metadata: Metadata = { title: "Saved articles", robots: { index: false, follow: true } };

export default function SavedPage() {
  return (
    <>
      <PageHeader eyebrow="Your reading list" title="Saved for later" description="Articles you bookmark are stored privately in this browser — no account needed." />
      <div className="container-page pb-20"><SavedList /></div>
    </>
  );
}
