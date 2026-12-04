import Image from "next/image";
import Link from "next/link";
import { ArrowLink } from "@/components/ui/arrow-link";
import type { ArticleCard } from "@/lib/data/types";

/** Sets the last two words of the headline in italic — the Workmint signature. */
function Headline({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  if (words.length < 4) return <>{text}</>;
  const tail = words.slice(-2).join(" ");
  return (
    <>
      {words.slice(0, -2).join(" ")} <em className="italic">{tail}</em>
    </>
  );
}

/**
 * Editorial hero: headline and standfirst on the left, a single photograph on
 * the right. Entrance is a gentle CSS fade (disabled for reduced motion).
 */
export function Hero({
  eyebrow, headline, subheading, primary, secondary, image, lead,
}: {
  eyebrow: string;
  headline: string;
  subheading: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  image: { src: string; alt: string; caption?: string } | null;
  lead?: ArticleCard;
}) {
  return (
    <section aria-labelledby="hero-title" className="border-b border-border">
      <div className="container-page grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-12 lg:gap-14 lg:py-20">
        <div className={image ? "lg:col-span-6" : "lg:col-span-9"}>
          {eyebrow && <p className="kicker animate-fade-up text-brand">{eyebrow}</p>}
          <h1 id="hero-title" className="display mt-4 animate-fade-up text-[2.75rem] leading-[1.02] text-ink [animation-delay:60ms] sm:text-[3.75rem] xl:text-[4.5rem]">
            <Headline text={headline} />
          </h1>
          {subheading && (
            <p className="mt-6 max-w-[34rem] animate-fade-up font-serif text-[1.1875rem] leading-relaxed text-muted [animation-delay:140ms] sm:text-[1.25rem]">
              {subheading}
            </p>
          )}
          <div className="mt-8 flex animate-fade-up flex-wrap items-center gap-x-6 gap-y-3 [animation-delay:220ms]">
            {primary.label && <ArrowLink href={primary.href} tone="solid">{primary.label}</ArrowLink>}
            {secondary.label && <ArrowLink href={secondary.href}>{secondary.label}</ArrowLink>}
          </div>
          {lead && (
            <Link href={`/articles/${lead.slug}`} className="group mt-12 hidden max-w-md animate-fade-up items-start gap-4 border-t border-border pt-5 [animation-delay:300ms] lg:flex">
              <span className="kicker shrink-0 pt-1 text-muted">Read now</span>
              <span className="font-serif text-[1.0625rem] leading-snug text-ink"><span className="headline-hover">{lead.title}</span></span>
            </Link>
          )}
        </div>
        {image && (
          <figure className="animate-fade-up [animation-delay:120ms] lg:col-span-6">
            <div className="frame aspect-[4/3] sm:aspect-[3/2] lg:aspect-[4/5] xl:aspect-[5/6]">
              <Image src={image.src} alt={image.alt} fill priority sizes="(max-width: 1024px) 100vw, 48vw" className="object-cover" />
            </div>
            {image.caption && <figcaption className="mt-3 text-[12.5px] text-muted">{image.caption}</figcaption>}
          </figure>
        )}
      </div>
    </section>
  );
}
