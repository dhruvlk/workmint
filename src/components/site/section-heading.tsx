import { ArrowLink } from "@/components/ui/arrow-link";
import { cn } from "@/lib/utils";

/**
 * Magazine section header: a hairline rule, a serif title, an optional
 * standfirst and a quiet "View all" link on the right.
 */
export function SectionHeading({
  eyebrow, title, href, linkLabel = "View all", className, id, description, size = "lg", as: Tag = "h2",
}: {
  eyebrow?: string; title: string; href?: string; linkLabel?: string; className?: string; id?: string;
  description?: string; size?: "md" | "lg"; as?: "h1" | "h2";
}) {
  return (
    <div className={cn("relative mb-8 border-t border-ink/80 pt-4 before:absolute before:-top-px before:left-0 before:h-[3px] before:w-12 before:bg-brand-fill sm:mb-10", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          {eyebrow && <p className="kicker mb-2 text-muted">{eyebrow}</p>}
          <Tag id={id} className={cn("display text-ink", size === "lg" ? "text-[2rem] sm:text-[2.5rem]" : "text-[1.65rem] sm:text-[1.9rem]")}>
            {title}
          </Tag>
          {description && <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">{description}</p>}
        </div>
        {href && <ArrowLink href={href} className="shrink-0 self-start sm:self-end sm:pb-1">{linkLabel}</ArrowLink>}
      </div>
    </div>
  );
}
