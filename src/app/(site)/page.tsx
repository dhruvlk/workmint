import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Hero } from "@/components/site/hero";
import { CategoryLabel, CompactCard, FeaturedCard, HorizontalCard, Meta, SponsoredCard, StandardCard, TrendingCard } from "@/components/site/article-cards";
import { SectionHeading } from "@/components/site/section-heading";
import { Reveal, Stagger, StaggerItem } from "@/components/site/reveal";
import { NewsletterForm } from "@/components/site/newsletter-form";
import { AdSlot } from "@/components/site/ad-slot";
import { EmptyState } from "@/components/site/empty-state";
import { JsonLd } from "@/components/site/json-ld";
import { HScroller } from "@/components/home/h-scroller";
import {
  getAds, getArticles, getAuthors, getCategories, getSeoSettings, getSiteSettings, getTrending,
} from "@/lib/data/public";
import { organizationJsonLd, pageMetadata, websiteJsonLd } from "@/lib/seo";
import type { ArticleCard } from "@/lib/data/types";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoSettings();
  return pageMetadata({
    title: seo.home_seo_title || seo.site_title,
    description: seo.home_meta_description || seo.site_description,
    path: "/",
    seo,
    absoluteTitle: true,
  });
}

const HOME_AD_KEYS = ["home_hero_bottom", "home_between_sections", "home_sidebar", "newsletter_sponsor"];
type Settings = Awaited<ReturnType<typeof getSiteSettings>>;
const titleOf = (s: Settings, key: string) => s.homepage.sections.find((x) => x.key === key)?.title ?? key;
const enabled = (s: Settings, key: string) => s.homepage.sections.find((x) => x.key === key)?.enabled ?? true;

export default async function HomePage() {
  const [settings, seo, featured, latest, trending, picks, popular, sponsored, categories, authors, ads] = await Promise.all([
    getSiteSettings(),
    getSeoSettings(),
    getArticles({ featured: true, limit: 4 }),
    getArticles({ limit: 10 }),
    getTrending(6),
    getArticles({ editorsPick: true, limit: 8 }),
    getArticles({ order: "popular", limit: 5 }),
    getArticles({ sponsoredOnly: true, limit: 3 }),
    getCategories(),
    getAuthors(true),
    getAds(HOME_AD_KEYS, { path: "/" }),
  ]);

  const adsense = settings.integrations.adsense_client_id;
  const consentRequired = settings.integrations.consent_required;
  const lead: ArticleCard | undefined = featured.items[0] ?? latest.items[0];
  const supporting = [...featured.items.slice(1), ...latest.items].filter((a, i, arr) => a.id !== lead?.id && arr.findIndex((b) => b.id === a.id) === i).slice(0, 3);
  const shown = new Set([lead?.id, ...supporting.map((a) => a.id)]);
  const latestList = latest.items.filter((a) => !shown.has(a.id)).slice(0, 6);
  const hasContent = latest.total > 0;

  const heroImage = settings.hero.show_3d
    ? settings.hero.image_url
      ? { src: settings.hero.image_url, alt: settings.hero.image_alt, caption: settings.hero.image_caption }
      : lead?.cover_image_url
        ? { src: lead.cover_image_url, alt: lead.cover_image_alt ?? lead.title, caption: "" }
        : null
    : null;

  const sections: Record<string, React.ReactNode> = {
    featured: lead ? (
      <section key="featured" aria-labelledby="featured-h" className="py-14 sm:py-20">
        <div className="container-page">
          <SectionHeading id="featured-h" title={titleOf(settings, "featured")} href="/explore?filter=featured" linkLabel="All featured" />
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <Reveal className="lg:col-span-7"><FeaturedCard a={lead} priority={!heroImage} /></Reveal>
            {supporting.length > 0 && (
              <Stagger className="divide-y divide-border border-t border-border lg:col-span-5 lg:border-t-0">
                {supporting.map((a) => (
                  <StaggerItem key={a.id} className="py-6 first:pt-6 lg:first:pt-0"><HorizontalCard a={a} size="md" /></StaggerItem>
                ))}
              </Stagger>
            )}
          </div>
        </div>
      </section>
    ) : null,

    latest: latestList.length ? (
      <section key="latest" aria-labelledby="latest-h" className="py-14 sm:py-20">
        <div className="container-page">
          <SectionHeading id="latest-h" title={titleOf(settings, "latest")} href="/latest" linkLabel="All latest" />
          <Stagger className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {latestList.map((a) => (
              <StaggerItem key={a.id}>{a.sponsored ? <SponsoredCard a={a} /> : <StandardCard a={a} />}</StaggerItem>
            ))}
          </Stagger>
          <AdSlot ads={ads.home_between_sections} adsenseClient={adsense} consentRequired={consentRequired} className="mt-16" />
        </div>
      </section>
    ) : null,

    trending: trending.length ? (
      <section key="trending" aria-labelledby="trending-h" className="bg-section py-14 sm:py-20">
        <div className="container-page">
          <SectionHeading id="trending-h" title={titleOf(settings, "trending")} eyebrow="What readers are reading this week" href="/trending" linkLabel="All trending" />
          <ol className="grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
            {trending.slice(0, 6).map((a, i) => (
              <li key={a.id} className="border-b border-border"><TrendingCard a={a} rank={i + 1} /></li>
            ))}
          </ol>
        </div>
      </section>
    ) : null,

    categories: categories.length ? (
      <section key="categories" aria-labelledby="cats-h" className="py-14 sm:py-20">
        <div className="container-page">
          <SectionHeading id="cats-h" title={titleOf(settings, "categories")} description="Every story lives in a topic. Pick one and go deeper." href="/categories" linkLabel="All topics" />
          <ul className="grid grid-cols-1 gap-x-10 border-t border-border sm:grid-cols-2 lg:grid-cols-3">
            {categories.slice(0, 9).map((c) => (
              <li key={c.id} className="min-w-0 border-b border-border">
                <Link href={`/category/${c.slug}`} className="group flex items-center gap-4 py-5">
                  {c.image_url && (
                    <span className="frame relative size-14 shrink-0 rounded-full">
                      <Image src={c.image_url} alt="" fill sizes="56px" unoptimized={c.image_url.endsWith(".svg")} className="object-cover transition-transform duration-500 group-hover:scale-105" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="display block text-[1.5rem] leading-tight text-ink group-hover:italic">{c.name}</span>
                    <span className="mt-0.5 block truncate text-[13px] text-muted">{c.description ?? `${c.article_count ?? 0} articles`}</span>
                  </span>
                  <span className="shrink-0 text-[12px] tabular-nums text-subtle">{c.article_count ?? 0}</span>
                  <ArrowRight aria-hidden className="size-4 shrink-0 -translate-x-1 text-ink opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    ) : null,

    editors_picks: picks.items.length ? (
      <section key="editors_picks" aria-labelledby="picks-h" className="overflow-hidden border-y border-border py-14 sm:py-20">
        <div className="container-page">
          <SectionHeading id="picks-h" title={titleOf(settings, "editors_picks")} eyebrow="Chosen by our editors" href="/explore?filter=editors-picks" />
          <HScroller label="editor's picks" controlsClassName="justify-end -mt-4">
            {picks.items.map((a) => (
              <div key={a.id} className="w-[80vw] shrink-0 snap-start sm:w-[20rem] lg:w-[22rem]"><StandardCard a={a} sizes="360px" showExcerpt={false} /></div>
            ))}
          </HScroller>
        </div>
      </section>
    ) : null,

    authors: authors.length ? (
      <section key="authors" aria-labelledby="authors-h" className="py-14 sm:py-20">
        <div className="container-page">
          <SectionHeading id="authors-h" title={titleOf(settings, "authors")} description="Practitioners first, writers second — every contributor writes from real experience." href="/authors" linkLabel="All writers" />
          <Stagger className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {authors.slice(0, 4).map((au) => (
              <StaggerItem key={au.id}>
                <Link href={`/authors/${au.slug}`} className="group block">
                  <span className="frame relative block size-20 rounded-full">
                    {au.avatar_url ? (
                      <Image src={au.avatar_url} alt="" fill sizes="80px" unoptimized={au.avatar_url.endsWith(".svg")} className="object-cover" />
                    ) : (
                      <span className="display absolute inset-0 flex items-center justify-center bg-brand-soft text-3xl text-ink">{au.name.charAt(0)}</span>
                    )}
                  </span>
                  <span className="mt-4 block font-serif text-[1.2rem] font-medium text-ink"><span className="headline-hover">{au.name}</span></span>
                  <span className="mt-0.5 block text-[13px] text-brand">{au.designation?.replace(/\s*\(sample author\)/i, "") ?? "Contributor"}</span>
                  {au.bio && <span className="mt-2 line-clamp-3 block text-[14px] leading-relaxed text-muted">{au.bio}</span>}
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>
    ) : null,

    newsletter: settings.newsletter.enabled ? (
      <section key="newsletter" id="newsletter" aria-labelledby="nl-h" className="scroll-mt-20 py-10 sm:py-14">
        <div className="container-page">
          <Reveal className="rounded-[var(--radius-card)] bg-brand-soft px-6 py-12 text-center sm:px-12 sm:py-16">
            <p className="kicker text-brand">The newsletter</p>
            <h2 id="nl-h" className="display mx-auto mt-3 max-w-2xl text-[2.25rem] text-ink sm:text-[3rem]">{settings.newsletter.headline}</h2>
            <p className="mx-auto mt-3 max-w-lg font-serif text-[1.125rem] leading-relaxed text-muted">{settings.newsletter.description}</p>
            <div className="mx-auto mt-8 max-w-lg text-left"><NewsletterForm source="homepage" consentText={settings.newsletter.consent_text} /></div>
            <AdSlot ads={ads.newsletter_sponsor} className="mx-auto mt-6 max-w-lg text-left" adsenseClient={adsense} consentRequired={consentRequired} />
          </Reveal>
        </div>
      </section>
    ) : null,

    most_read: popular.items.length ? (
      <section key="most_read" aria-labelledby="mostread-h" className="py-14 sm:py-20">
        <div className="container-page grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SectionHeading id="mostread-h" title={titleOf(settings, "most_read")} size="md" className="mb-2 sm:mb-2" />
            <ol className="divide-y divide-border">
              {popular.items.map((a, i) => <li key={a.id}><CompactCard a={a} index={i + 1} /></li>)}
            </ol>
          </div>
          {sponsored.items.length > 0 && enabled(settings, "sponsored") ? (
            <div className="lg:col-span-8">
              <SectionHeading title={titleOf(settings, "sponsored")} eyebrow="Partner content · clearly labelled" size="md" />
              <div className="grid gap-6 sm:grid-cols-2">
                {sponsored.items.slice(0, 2).map((a) => <SponsoredCard key={a.id} a={a} />)}
              </div>
            </div>
          ) : (
            <div className="lg:col-span-8 lg:pl-8">
              <AdSlot ads={ads.home_sidebar} adsenseClient={adsense} consentRequired={consentRequired} className="mx-auto max-w-sm" />
            </div>
          )}
        </div>
        {sponsored.items.length > 0 && enabled(settings, "sponsored") && ads.home_sidebar?.length ? (
          <div className="container-page mt-12"><AdSlot ads={ads.home_sidebar} adsenseClient={adsense} consentRequired={consentRequired} className="mx-auto max-w-sm" /></div>
        ) : null}
      </section>
    ) : null,

    // Rendered beside "Most read" when that section is on; standalone otherwise.
    sponsored: !enabled(settings, "most_read") && sponsored.items.length ? (
      <section key="sponsored" className="py-14 sm:py-20">
        <div className="container-page">
          <SectionHeading title={titleOf(settings, "sponsored")} eyebrow="Partner content · clearly labelled" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{sponsored.items.map((a) => <SponsoredCard key={a.id} a={a} />)}</div>
        </div>
      </section>
    ) : null,

    highlights: latest.items.length >= 3 ? (
      <section key="highlights" aria-labelledby="brief-h" className="border-t border-border py-14 sm:py-20">
        <div className="container-page">
          <SectionHeading id="brief-h" title={titleOf(settings, "highlights")} size="md" />
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {latest.items.slice(0, 6).map((a) => (
              <li key={a.id} className="border-b border-border py-4">
                <Link href={`/articles/${a.slug}`} className="group block">
                  <CategoryLabel a={a} />
                  <span className="mt-1 block font-serif text-[1.0625rem] text-ink"><span className="headline-hover">{a.title}</span></span>
                  <Meta a={a} className="mt-1" showAuthor={false} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    ) : null,
  };

  return (
    <>
      <JsonLd data={websiteJsonLd(seo)} />
      <JsonLd data={organizationJsonLd(seo, Object.values(settings.social))} />
      <Hero
        eyebrow={settings.hero.eyebrow}
        headline={settings.hero.headline}
        subheading={settings.hero.subheading}
        primary={{ label: settings.hero.primary_cta_label, href: settings.hero.primary_cta_href }}
        secondary={{ label: settings.hero.secondary_cta_label, href: settings.hero.secondary_cta_href }}
        image={heroImage}
        lead={heroImage && settings.hero.image_url ? lead : undefined}
      />
      {ads.home_hero_bottom?.length ? (
        <div className="container-page pt-10"><AdSlot ads={ads.home_hero_bottom} adsenseClient={adsense} consentRequired={consentRequired} /></div>
      ) : null}
      {!hasContent && (
        <div className="container-page py-16">
          <EmptyState title="No stories published yet" description="Once articles are published from the admin dashboard they will appear here automatically." />
        </div>
      )}
      {settings.homepage.sections.filter((s) => s.enabled).map((s) => sections[s.key] ?? null)}
    </>
  );
}
