import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Info } from "lucide-react";
import {
  getAdjacentArticles, getAds, getApprovedComments, getArticleBySlug, getArticles, getRelatedArticles,
  getSeoSettings, getSiteSettings,
} from "@/lib/data/public";
import { adInsertionPoints, prepareArticleHtml, sanitizeRichText } from "@/lib/html";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/utils";
import type { Article } from "@/lib/data/types";
import { CoverImage } from "@/components/site/cover-image";
import { AuthorAvatar, StandardCard } from "@/components/site/article-cards";
import { AdSlot } from "@/components/site/ad-slot";
import { SectionHeading } from "@/components/site/section-heading";
import { JsonLd } from "@/components/site/json-ld";
import { NewsletterForm } from "@/components/site/newsletter-form";
import { PageViewTracker } from "@/components/site/page-view-tracker";
import { ReadingProgress } from "@/components/article/reading-progress";
import { TableOfContents } from "@/components/article/toc";
import { ArticleToolbar } from "@/components/article/article-toolbar";
import { Comments } from "@/components/article/comments";

export const revalidate = 60;

export async function generateStaticParams() {
  const { items } = await getArticles({ limit: 30 });
  return items.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [a, seo] = await Promise.all([getArticleBySlug(slug), getSeoSettings()]);
  if (!a) return { title: "Article not found", robots: { index: false } };
  const title = a.seo_title || a.title;
  const description = a.meta_description || a.excerpt || a.subtitle;
  const base = pageMetadata({
    title, description, path: `/articles/${a.slug}`, seo, type: "article", noindex: !a.robots_index,
    image: a.og_image_url || `/og/article/${a.slug}`,
  });
  return {
    ...base,
    keywords: [a.focus_keyword, ...a.secondary_keywords, ...a.tags.map((t) => t.name)].filter(Boolean) as string[],
    alternates: { canonical: a.canonical_url || absoluteUrl(`/articles/${a.slug}`, seo) },
    robots: {
      index: seo.index_site && a.robots_index,
      follow: a.robots_follow,
      googleBot: { index: seo.index_site && a.robots_index, follow: a.robots_follow, "max-image-preview": "large" },
    },
    openGraph: {
      ...base.openGraph,
      type: "article",
      title: a.og_title || title,
      description: a.og_description || description || undefined,
      publishedTime: a.published_at ?? undefined,
      modifiedTime: a.updated_at,
      authors: a.author ? [absoluteUrl(`/authors/${a.author.slug}`, seo)] : undefined,
      section: a.category?.name,
      tags: a.tags.map((t) => t.name),
    },
    twitter: {
      ...base.twitter,
      title: a.og_title || title,
      description: a.og_description || description || undefined,
      images: [absoluteUrl(a.twitter_image_url || a.og_image_url || `/og/article/${a.slug}`, seo)],
    },
    authors: a.author ? [{ name: a.author.name, url: `/authors/${a.author.slug}` }] : undefined,
  };
}

const AD_KEYS = ["article_top", "article_after_intro", "article_middle", "article_conclusion", "article_sidebar", "article_footer", "newsletter_sponsor"];

function Disclosure({ a, label }: { a: Article; label: string }) {
  const s = a.sponsorship!;
  const text = s.disclosure_text.replaceAll("{sponsor}", s.sponsor_name);
  return (
    <aside role="note" aria-label="Sponsored content disclosure" className="flex gap-3 rounded-[var(--radius-card)] border border-[color-mix(in_oklab,var(--accent-fill)_45%,var(--border))] bg-accent-soft/70 p-4 text-[14px] leading-relaxed text-ink-soft">
      <Info className="mt-0.5 size-4 shrink-0 text-accent" />
      <div>
        <p className="kicker text-accent">
          {label} · {s.sponsor_type.replaceAll("_", " ")}
        </p>
        <p className="mt-1">{text}</p>
        {s.sponsor_url && (
          <a href={s.sponsor_url} target="_blank" rel={`${s.link_rel} noopener noreferrer`} className="mt-1 inline-block font-medium text-ink underline decoration-accent-fill underline-offset-2">
            About {s.sponsor_name}
          </a>
        )}
      </div>
    </aside>
  );
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) notFound();

  const [settings, seo, related, adjacent, comments, ads] = await Promise.all([
    getSiteSettings(),
    getSeoSettings(),
    getRelatedArticles(article, 3),
    getAdjacentArticles(article.published_at),
    article.allow_comments ? getApprovedComments(article.id) : Promise.resolve([]),
    getAds(AD_KEYS, { categoryId: article.category?.id ?? null, path: `/articles/${article.slug}` }),
  ]);

  const sponsoredRel = article.sponsorship?.link_rel ?? null;
  const { blocks, toc } = prepareArticleHtml(sanitizeRichText(article.content_html), { sponsoredRel });
  const points = adInsertionPoints(blocks.length);
  const adsense = settings.integrations.adsense_client_id;
  const consentRequired = settings.integrations.consent_required;
  const url = absoluteUrl(`/articles/${article.slug}`, seo);
  const updated = article.updated_at && article.published_at && new Date(article.updated_at).getTime() - new Date(article.published_at).getTime() > 864e5;
  const disclosurePos = article.sponsorship?.disclosure_position ?? "top";
  const sponsoredLabel = settings.sponsored.label;
  const commentsOpen = article.allow_comments && settings.comments.enabled;

  const inline = (key: string) => <AdSlot key={key} ads={ads[key]} adsenseClient={adsense} consentRequired={consentRequired} className="chrome-hide !my-12" />;

  const body: React.ReactNode[] = [];
  blocks.forEach((html, i) => {
    body.push(<div key={`b${i}`} className="contents" dangerouslySetInnerHTML={{ __html: html }} />);
    if (i === points.afterIntro) body.push(inline("article_after_intro"));
    if (i === points.middle) body.push(inline("article_middle"));
    if (i === points.conclusion) body.push(inline("article_conclusion"));
  });

  const crumbs = [
    { name: "Home", path: "/" },
    ...(article.category ? [{ name: article.category.name, path: `/category/${article.category.slug}` }] : []),
    { name: article.title, path: `/articles/${article.slug}` },
  ];

  return (
    <>
      <JsonLd data={articleJsonLd(article, seo)} />
      <JsonLd data={breadcrumbJsonLd(crumbs, seo)} />
      <ReadingProgress />
      <PageViewTracker articleId={article.id} />

      <article>
        {ads.article_top?.length ? (
          <div className="container-page chrome-hide pt-6">
            <AdSlot ads={ads.article_top} adsenseClient={adsense} consentRequired={consentRequired} />
          </div>
        ) : null}

        <header className="container-page pt-8 sm:pt-14">
          <div className="focus-widen mx-auto max-w-[720px]">
            <nav aria-label="Breadcrumb" className="chrome-hide text-[13px] text-muted">
              <ol className="flex flex-wrap items-center gap-1.5">
                {crumbs.slice(0, -1).map((c) => (
                  <li key={c.path} className="flex items-center gap-1.5">
                    <Link href={c.path} className="hover:text-ink">{c.name}</Link>
                    <span aria-hidden className="text-border-strong">/</span>
                  </li>
                ))}
                <li aria-current="page" className="max-w-[16rem] truncate text-subtle">{article.title}</li>
              </ol>
            </nav>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {article.category && (
                <Link href={`/category/${article.category.slug}`} className="kicker text-brand hover:text-ink">{article.category.name}</Link>
              )}
              {article.sponsorship && (
                <span className="kicker inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,var(--accent-fill)_60%,transparent)] px-2.5 py-1 text-accent">{sponsoredLabel}</span>
              )}
            </div>
            <h1 className="display mt-4 text-[2.4rem] leading-[1.06] text-ink sm:text-[3.25rem] lg:text-[3.6rem]">{article.title}</h1>
            {article.subtitle && <p className="mt-5 font-serif text-[1.25rem] italic leading-relaxed text-muted sm:text-[1.4rem]">{article.subtitle}</p>}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
              <div className="flex items-center gap-3">
                {article.author && <AuthorAvatar src={article.author.avatar_url} name={article.author.name} size={42} />}
                <div className="text-[14px]">
                  {article.author ? (
                    <Link href={`/authors/${article.author.slug}`} className="font-medium text-ink hover:text-brand" rel="author">{article.author.name}</Link>
                  ) : (
                    <span className="font-medium text-ink">Workmint Editorial</span>
                  )}
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted">
                    {article.published_at && <time dateTime={article.published_at}>{formatDate(article.published_at)}</time>}
                    {updated && (
                      <>
                        <span aria-hidden className="text-border-strong">·</span>
                        <span>Updated <time dateTime={article.updated_at}>{formatDate(article.updated_at)}</time></span>
                      </>
                    )}
                    <span aria-hidden className="text-border-strong">·</span>
                    <span>{article.reading_time} min read</span>
                  </p>
                </div>
              </div>
              <ArticleToolbar
                url={url}
                title={article.title}
                articleId={article.id}
                bookmark={{ slug: article.slug, title: article.title, excerpt: article.excerpt, cover_image_url: article.cover_image_url, category: article.category?.name ?? null, reading_time: article.reading_time }}
              />
            </div>
          </div>
        </header>

        {article.cover_image_url && (
          <figure className="container-page mt-10 sm:mt-12">
            <div className="frame relative mx-auto aspect-[3/2] max-w-[1080px] sm:aspect-[16/9]">
              <CoverImage src={article.cover_image_url} alt={article.cover_image_alt ?? article.title} priority sizes="(max-width: 1100px) 100vw, 1080px" />
            </div>
            {article.cover_image_caption && (
              <figcaption className="mx-auto mt-3 max-w-[1080px] text-[13px] text-muted">{article.cover_image_caption}</figcaption>
            )}
          </figure>
        )}

        <div className="container-page mt-12 pb-16 sm:mt-14">
          <div className="mx-auto grid max-w-[1180px] gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,720px)_minmax(0,1fr)]">
            {/* Left rail: contents on wide screens (the text column stays centred) */}
            <div className="chrome-hide hidden xl:block">
              {article.show_toc && (
                <div className="sticky top-24 ml-auto max-w-[210px]"><TableOfContents items={toc} /></div>
              )}
            </div>

            <div className="focus-widen mx-auto w-full min-w-0 max-w-[720px]">
              {article.sponsorship && (disclosurePos === "top" || disclosurePos === "both") && (
                <div className="mb-8"><Disclosure a={article} label={sponsoredLabel} /></div>
              )}
              {article.show_toc && <div className="chrome-hide mb-8 xl:hidden"><TableOfContents items={toc} variant="inline" /></div>}

              <div id="article-body" className="article-body" data-size="md">{body}</div>

              {article.sponsorship && (disclosurePos === "bottom" || disclosurePos === "both") && (
                <div className="mt-10"><Disclosure a={article} label={sponsoredLabel} /></div>
              )}

              {article.tags.length > 0 && (
                <div className="mt-12 flex flex-wrap items-center gap-2 border-t border-border pt-6">
                  <span className="kicker mr-1 text-muted">Topics</span>
                  {article.tags.map((t) => (
                    <Link key={t.id} href={`/tags/${t.slug}`} className="rounded-full border border-border px-3 py-1 text-[13px] text-ink-soft transition-colors hover:border-ink hover:text-ink">
                      {t.name}
                    </Link>
                  ))}
                </div>
              )}

              <div className="chrome-hide mt-6 flex items-center justify-between gap-4 border-y border-border py-4">
                <span className="text-[13px] text-muted">Enjoyed this piece? Share it or save it for later.</span>
                <ArticleToolbar
                  url={url}
                  title={article.title}
                  articleId={article.id}
                  compact
                  bookmark={{ slug: article.slug, title: article.title, excerpt: article.excerpt, cover_image_url: article.cover_image_url, category: article.category?.name ?? null, reading_time: article.reading_time }}
                />
              </div>

              <AdSlot ads={ads.article_footer} adsenseClient={adsense} consentRequired={consentRequired} className="chrome-hide mt-12" />

              {article.author && (
                <section aria-label="About the author" className="chrome-hide mt-12 flex flex-col gap-5 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6 sm:flex-row sm:p-7">
                  <AuthorAvatar src={article.author.avatar_url} name={article.author.name} size={64} className="self-start" />
                  <div className="min-w-0">
                    <p className="kicker text-muted">Written by</p>
                    <Link href={`/authors/${article.author.slug}`} className="display mt-1.5 block text-[1.75rem] leading-tight text-ink hover:text-brand">{article.author.name}</Link>
                    {article.author.designation && <p className="mt-0.5 text-[13px] text-brand">{article.author.designation}</p>}
                    {article.author.bio && <p className="mt-3 font-serif text-[1.0625rem] leading-relaxed text-ink-soft">{article.author.bio}</p>}
                    <Link href={`/authors/${article.author.slug}`} className="group mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-ink">
                      <span className="link-underline">More from {article.author.name.split(" ")[0]}</span> <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </section>
              )}

              {settings.newsletter.enabled && (
                <section aria-label="Newsletter" className="chrome-hide mt-8 rounded-[var(--radius-card)] bg-brand-soft p-6 sm:p-7">
                  <p className="display text-[1.6rem] leading-tight text-ink">{settings.newsletter.headline}</p>
                  <p className="mt-1.5 text-[14px] text-muted">{settings.newsletter.description}</p>
                  <div className="mt-4"><NewsletterForm compact source="article" consentText={settings.newsletter.consent_text} /></div>
                  <AdSlot ads={ads.newsletter_sponsor} className="mt-4" adsenseClient={adsense} consentRequired={consentRequired} />
                </section>
              )}

              {(adjacent.prev || adjacent.next) && (
                <nav aria-label="More articles" className="chrome-hide mt-12 grid border-y border-border sm:grid-cols-2">
                  {adjacent.prev ? (
                    <Link href={`/articles/${adjacent.prev.slug}`} className="group py-6 sm:pr-6">
                      <span className="inline-flex items-center gap-1 text-[12px] text-muted"><ArrowLeft className="size-3.5" /> Previous</span>
                      <p className="mt-1.5 font-serif text-[1.125rem] font-medium leading-snug text-ink"><span className="headline-hover">{adjacent.prev.title}</span></p>
                    </Link>
                  ) : <span />}
                  {adjacent.next && (
                    <Link href={`/articles/${adjacent.next.slug}`} className="group border-t border-border py-6 text-right sm:border-l sm:border-t-0 sm:pl-6">
                      <span className="inline-flex items-center gap-1 text-[12px] text-muted">Next <ArrowRight className="size-3.5" /></span>
                      <p className="mt-1.5 font-serif text-[1.125rem] font-medium leading-snug text-ink"><span className="headline-hover">{adjacent.next.title}</span></p>
                    </Link>
                  )}
                </nav>
              )}

              <div className="chrome-hide mt-14">
                <Comments articleId={article.id} comments={comments} open={commentsOpen} />
              </div>
            </div>

            {/* Right rail — restrained: one ad slot on wide screens */}
            <aside className="chrome-hide hidden xl:block">
              <div className="sticky top-24 max-w-[240px]">
                <AdSlot ads={ads.article_sidebar} adsenseClient={adsense} consentRequired={consentRequired} />
              </div>
            </aside>
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section aria-labelledby="related-h" className="chrome-hide bg-section py-14 sm:py-20">
          <div className="container-page">
            <SectionHeading id="related-h" title="Keep reading" href={article.category ? `/category/${article.category.slug}` : "/latest"} linkLabel={article.category ? `More in ${article.category.name}` : "Latest articles"} />
            <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((a) => <StandardCard key={a.id} a={a} />)}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
