import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Editorial call-to-action.
 * - "text":    quiet underlined link with a sliding arrow (default)
 * - "solid":   ink pill — the primary action on a page
 * - "outline": hairline pill — the secondary action
 * Renders a Link, an external <a>, or a <button> when no href.
 */
export function ArrowLink({
  href,
  children,
  className,
  tone = "text",
  external,
  type = "button",
}: {
  href?: string;
  children: React.ReactNode;
  className?: string;
  tone?: "text" | "solid" | "outline";
  external?: boolean;
  type?: "button" | "submit";
}) {
  const classes = cn(
    "group inline-flex items-center gap-2 text-sm font-medium transition-colors duration-200",
    tone === "text" && "text-ink hover:text-brand",
    tone === "solid" && "h-11 rounded-full bg-brand-strong px-5 text-brand-contrast hover:bg-brand-strong-hover",
    tone === "outline" && "h-11 rounded-full border border-border-strong px-5 text-ink hover:border-ink",
    className,
  );
  const inner = (
    <>
      <span className={cn(tone === "text" && "link-underline group-hover:bg-[length:100%_1px]")}>{children}</span>
      <ArrowRight aria-hidden className="size-4 shrink-0 transition-transform duration-300 ease-[var(--ease-premium)] group-hover:translate-x-0.5" />
    </>
  );
  if (!href) return <button type={type} className={classes}>{inner}</button>;
  if (external) return <a href={href} className={classes} target="_blank" rel="noopener noreferrer">{inner}</a>;
  return <Link href={href} className={classes}>{inner}</Link>;
}
