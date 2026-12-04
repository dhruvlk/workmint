import Link from "next/link";
import Image from "next/image";
import type { ArticleCard as Card } from "@/lib/data/types";
import { CoverImage } from "@/components/site/cover-image";
import { cn, formatDate } from "@/lib/utils";

/* ---------------------------------------------------------------------------
   Workmint card system — one editorial language for every variant:
   3:2 photography, a navy kicker with an aqua dot, a serif headline whose underline draws in
   on hover, and quiet sans-serif metadata. No shadows, no gradients.
--------------------------------------------------------------------------- */

export function Meta({ a, className, showAuthor = true, showDate = true }: { a: Card; className?: string; showAuthor?: boolean; showDate?: boolean }) {
  const parts: React.ReactNode[] = [];
  if (showAuthor && a.author) parts.push(<span key="a" className="font-medium text-ink-soft">{a.author.name}</span>);
  if (showDate && a.published_at) parts.push(<time key="d" dateTime={a.published_at}>{formatDate(a.published_at)}</time>);
  parts.push(<span key="r">{a.reading_time} min read</span>);
  return (
    <p className={cn("flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] leading-5 text-muted", className)}>
      {parts.map((p, i) => (
        <span key={i} className="inline-flex items-center gap-x-1.5">
          {i > 0 && <span aria-hidden className="text-border-strong">·</span>}
          {p}
        </span>
      ))}
    </p>
  );
}

/** Category kicker, or an explicit "Sponsored" disclosure. */
export function CategoryLabel({ a, className, link = false }: { a: Pick<Card, "sponsored" | "category">; className?: string; link?: boolean }) {
  if (a.sponsored) {
    return (
      <span className={cn("kicker inline-flex items-center gap-1.5 text-accent", className)}>
        <span aria-hidden className="size-1.5 rounded-full bg-accent-fill ring-1 ring-ink/30" />
        Sponsored{a.sponsored.sponsor_name ? ` · ${a.sponsored.sponsor_name}` : ""}
      </span>
    );
  }
  if (!a.category) return null;
  const cls = cn("kicker inline-flex items-center gap-1.5 text-brand before:size-1.5 before:shrink-0 before:rounded-full before:bg-brand-fill", className);
  return link ? (
    <Link href={`/category/${a.category.slug}`} className={cn(cls, "relative z-10 hover:text-ink")}>{a.category.name}</Link>
  ) : (
    <span className={cls}>{a.category.name}</span>
  );
}

const imgHover = "transition-[transform,opacity] duration-700 ease-[var(--ease-premium)] group-hover:scale-[1.015]";

/** Lead story: large image, display headline, standfirst. */
export function FeaturedCard({ a, priority, className }: { a: Card; priority?: boolean; className?: string }) {
  return (
    <article className={cn("group", className)}>
      <Link href={`/articles/${a.slug}`} className="block">
        <div className="frame aspect-[3/2]">
          <CoverImage src={a.cover_image_url} alt={a.cover_image_alt} priority={priority} sizes="(max-width: 1024px) 100vw, 60vw" className={imgHover} />
        </div>
        <div className="mt-5">
          <CategoryLabel a={a} />
          <h3 className="display mt-2.5 text-[2rem] text-ink sm:text-[2.6rem] lg:text-[2.85rem]">
            <span className="headline-hover">{a.title}</span>
          </h3>
          {a.excerpt && <p className="mt-3 max-w-2xl font-serif text-[1.125rem] leading-relaxed text-muted">{a.excerpt}</p>}
          <Meta a={a} className="mt-4" />
        </div>
      </Link>
    </article>
  );
}

/** Default vertical card. */
export function StandardCard({ a, sizes, priority, className, showExcerpt = true }: { a: Card; sizes?: string; priority?: boolean; className?: string; showExcerpt?: boolean }) {
  return (
    <article className={cn("group flex h-full flex-col", className)}>
      <Link href={`/articles/${a.slug}`} className="flex h-full flex-col">
        <div className="frame aspect-[3/2]">
          <CoverImage src={a.cover_image_url} alt="" sizes={sizes ?? "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"} priority={priority} className={imgHover} />
        </div>
        <div className="flex flex-1 flex-col pt-4">
          <CategoryLabel a={a} />
          <h3 className="display mt-2 text-[1.5rem] leading-[1.12] text-ink">
            <span className="headline-hover">{a.title}</span>
          </h3>
          {showExcerpt && a.excerpt && <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-muted">{a.excerpt}</p>}
          <Meta a={a} className="mt-auto pt-3.5" />
        </div>
      </Link>
    </article>
  );
}

/** Image left, text right — for lists and supporting stories. */
export function HorizontalCard({ a, className, size = "md" }: { a: Card; className?: string; size?: "sm" | "md" }) {
  return (
    <article className={cn("group", className)}>
      <Link href={`/articles/${a.slug}`} className={cn("grid items-start gap-4 sm:gap-5", size === "sm" ? "grid-cols-[96px_1fr]" : "grid-cols-[112px_1fr] sm:grid-cols-[200px_1fr]")}>
        <div className="frame aspect-[3/2] sm:aspect-[4/3]">
          <CoverImage src={a.cover_image_url} alt="" sizes="200px" className={imgHover} />
        </div>
        <div className="min-w-0">
          <CategoryLabel a={a} />
          <h3 className={cn("mt-1.5 font-serif font-medium leading-snug text-ink", size === "sm" ? "text-[1rem]" : "text-[1.0625rem] sm:text-[1.3rem]")}>
            <span className="headline-hover">{a.title}</span>
          </h3>
          {size === "md" && a.excerpt && <p className="mt-1.5 line-clamp-2 hidden text-[14.5px] leading-relaxed text-muted sm:block">{a.excerpt}</p>}
          <Meta a={a} className="mt-2" showDate={size === "md"} />
        </div>
      </Link>
    </article>
  );
}

/** Text-only row. */
export function CompactCard({ a, index, className }: { a: Card; index?: number; className?: string }) {
  return (
    <article className={cn("group", className)}>
      <Link href={`/articles/${a.slug}`} className="flex gap-4 py-4">
        {index !== undefined && <span aria-hidden className="display w-7 shrink-0 text-[1.5rem] leading-[1.1] text-subtle">{index}</span>}
        <div className="min-w-0">
          <CategoryLabel a={a} />
          <h3 className="mt-1 font-serif text-[1.0625rem] font-medium leading-snug text-ink">
            <span className="headline-hover">{a.title}</span>
          </h3>
          <Meta a={a} className="mt-1 text-[12.5px]" showAuthor={false} />
        </div>
      </Link>
    </article>
  );
}

/** Numbered editorial list item (trending, most read). */
export function TrendingCard({ a, rank, className }: { a: Card; rank: number; className?: string }) {
  return (
    <article className={cn("group", className)}>
      <Link href={`/articles/${a.slug}`} className="grid grid-cols-[2.75rem_1fr] gap-3 py-5 sm:grid-cols-[3.5rem_1fr]">
        <span aria-hidden className="display text-[2.25rem] leading-[0.9] text-brand-fill transition-colors duration-300 group-hover:text-ink sm:text-[2.75rem]">{rank}</span>
        <div className="min-w-0">
          <CategoryLabel a={a} />
          <h3 className="mt-1.5 font-serif text-[1.15rem] font-medium leading-snug text-ink sm:text-[1.25rem]">
            <span className="headline-hover">{a.title}</span>
          </h3>
          <Meta a={a} className="mt-1.5" showDate={false} />
        </div>
      </Link>
    </article>
  );
}

/** Sponsored article — visibly set apart: tinted panel + explicit disclosure. */
export function SponsoredCard({ a, className }: { a: Card; className?: string }) {
  return (
    <article className={cn("group flex h-full flex-col rounded-[var(--radius-card)] border border-border bg-accent-soft/60 p-4", className)}>
      <p className="mb-3 flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.12em] text-accent">
        <span>Partner content</span>
        {a.sponsored?.sponsor_name && <span className="normal-case tracking-normal text-muted">with {a.sponsored.sponsor_name}</span>}
      </p>
      <Link href={`/articles/${a.slug}`} className="flex flex-1 flex-col">
        <div className="frame aspect-[3/2]">
          <CoverImage src={a.cover_image_url} alt="" sizes="(max-width: 768px) 100vw, 33vw" className={imgHover} />
        </div>
        <h3 className="display mt-4 text-[1.4rem] leading-[1.15] text-ink">
          <span className="headline-hover">{a.title}</span>
        </h3>
        {a.excerpt && <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-muted">{a.excerpt}</p>}
        <p className="mt-auto pt-4 text-[12px] text-muted">Paid partnership · produced with editorial oversight</p>
      </Link>
    </article>
  );
}

export function AuthorAvatar({ src, name, size = 40, className }: { src?: string | null; name: string; size?: number; className?: string }) {
  if (!src) {
    return (
      <span
        className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-display text-ink", className)}
        style={{ width: size, height: size, fontSize: size * 0.46 }}
        aria-hidden
      >
        {name.charAt(0)}
      </span>
    );
  }
  return <Image src={src} alt={name} width={size} height={size} unoptimized={/\.svg/.test(src)} className={cn("shrink-0 rounded-full object-cover", className)} />;
}
