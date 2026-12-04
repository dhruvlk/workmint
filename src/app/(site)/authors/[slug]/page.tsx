import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { getArticles, getAuthorBySlug, getAuthors, getSeoSettings } from "@/lib/data/public";
import { pageMetadata, personJsonLd } from "@/lib/seo";
import Image from "next/image";
import { SectionHeading } from "@/components/site/section-heading";
import { ArticleGrid } from "@/components/site/article-grid";
import { Pagination, parsePage } from "@/components/site/pagination";
import { JsonLd } from "@/components/site/json-ld";

export const revalidate = 120;
const PER_PAGE = 12;

export async function generateStaticParams() {
  return (await getAuthors()).map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [a, seo] = await Promise.all([getAuthorBySlug(slug), getSeoSettings()]);
  if (!a) return { title: "Author not found", robots: { index: false } };
  return pageMetadata({ title: a.name, description: a.bio || `Articles by ${a.name}`, path: `/authors/${a.slug}`, seo, type: "profile", image: a.avatar_url && !a.avatar_url.endsWith(".svg") ? a.avatar_url : null });
}

export default async function AuthorPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const { slug } = await params;
  const page = parsePage((await searchParams).page);
  const author = await getAuthorBySlug(slug);
  if (!author) notFound();
  const [{ items, total }, seo] = await Promise.all([
    getArticles({ authorId: author.id, limit: PER_PAGE, offset: (page - 1) * PER_PAGE }),
    getSeoSettings(),
  ]);
  const links = Object.entries(author.social_links ?? {}).filter(([, v]) => typeof v === "string" && v.startsWith("http"));
  return (
    <>
      <JsonLd data={personJsonLd(author, seo)} />
      <header className="mb-12 border-b border-border">
        <div className="container-page flex flex-col gap-8 pb-12 pt-12 sm:flex-row sm:items-center sm:pb-14 sm:pt-16">
          <span className="frame relative block size-28 shrink-0 rounded-full sm:size-36">
            {author.avatar_url ? (
              <Image src={author.avatar_url} alt={author.name} fill priority sizes="144px" className="object-cover" />
            ) : (
              <span className="display absolute inset-0 flex items-center justify-center bg-brand-soft text-6xl text-ink">{author.name.charAt(0)}</span>
            )}
          </span>
          <div className="min-w-0">
            <p className="kicker text-brand">{author.designation ?? "Writer"}</p>
            <h1 className="display mt-2 text-[2.6rem] leading-[1.04] text-ink sm:text-[3.5rem]">{author.name}</h1>
            {author.bio && <p className="mt-4 max-w-2xl font-serif text-[1.1875rem] leading-relaxed text-muted">{author.bio}</p>}
            {links.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
                {links.map(([k, v]) => (
                  <a key={k} href={v} target="_blank" rel="noopener noreferrer me" className="inline-flex items-center gap-1 text-[14px] capitalize text-ink-soft hover:text-ink">
                    <span className="link-underline">{k}</span> <ArrowUpRight className="size-3.5" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>
      <div className="container-page pb-20">
        <SectionHeading title={`${total} ${total === 1 ? "story" : "stories"} by ${author.name}`} size="md" />
        <ArticleGrid items={items} emptyTitle="No published stories yet" />
        <Pagination page={page} totalPages={Math.ceil(total / PER_PAGE)} hrefFor={(p) => `/authors/${author.slug}${p > 1 ? `?page=${p}` : ""}`} />
      </div>
    </>
  );
}
