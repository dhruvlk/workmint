import type { Metadata } from "next";
import Link from "next/link";
import { getAuthors, getSeoSettings } from "@/lib/data/public";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/site/page-header";
import Image from "next/image";
import { EmptyState } from "@/components/site/empty-state";
import { Stagger, StaggerItem } from "@/components/site/reveal";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings();
  return pageMetadata({ title: "Writers", description: "Meet the practitioners and editors who write for Workmint.", path: "/authors", seo });
}

export default async function AuthorsPage() {
  const authors = await getAuthors();
  return (
    <>
      <PageHeader eyebrow="Writers" title="Our writers" description="Practitioners first, writers second — every contributor writes from real experience." />
      <div className="container-page pb-20">
        {authors.length === 0 ? <EmptyState title="No writers yet" /> : (
          <Stagger className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {authors.map((a) => (
              <StaggerItem key={a.id}>
                <Link href={`/authors/${a.slug}`} className="group flex gap-5 border-t border-border pt-6">
                  <span className="frame relative block size-20 shrink-0 rounded-full">
                    {a.avatar_url ? (
                      <Image src={a.avatar_url} alt="" fill sizes="80px" unoptimized={a.avatar_url.endsWith(".svg")} className="object-cover" />
                    ) : (
                      <span className="display absolute inset-0 flex items-center justify-center bg-brand-soft text-3xl text-ink">{a.name.charAt(0)}</span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <h2 className="font-serif text-[1.25rem] font-medium leading-snug text-ink"><span className="headline-hover">{a.name}</span></h2>
                    <span className="mt-0.5 block text-[13px] text-brand">{a.designation ?? "Contributor"}</span>
                    {a.bio && <span className="mt-2 line-clamp-3 block text-[14px] leading-relaxed text-muted">{a.bio}</span>}
                  </span>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        )}
      </div>
    </>
  );
}
