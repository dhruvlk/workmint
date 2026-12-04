import { cn } from "@/lib/utils";

/**
 * Shared page masthead: kicker, serif display title, standfirst, and an
 * optional slot (filters, counts). Calm, left-aligned, closed by a hairline.
 */
export function PageHeader({ eyebrow, title, description, children, className, align = "left" }: {
  eyebrow?: string; title: string; description?: string | null; children?: React.ReactNode; className?: string; align?: "left" | "center";
}) {
  return (
    <header className={cn("mb-10 border-b border-border sm:mb-14", className)}>
      <div className={cn("container-page pb-10 pt-12 sm:pb-14 sm:pt-16", align === "center" && "text-center")}>
        {eyebrow && <p className="kicker animate-fade-up text-brand">{eyebrow}</p>}
        <h1 className={cn("display mt-3 max-w-4xl animate-fade-up text-[2.6rem] leading-[1.04] text-ink [animation-delay:50ms] sm:text-[3.5rem]", align === "center" && "mx-auto")}>
          {title}
        </h1>
        {description && (
          <p className={cn("mt-4 max-w-2xl animate-fade-up font-serif text-[1.1875rem] leading-relaxed text-muted [animation-delay:100ms]", align === "center" && "mx-auto")}>
            {description}
          </p>
        )}
        {children && <div className="mt-8 animate-fade-up [animation-delay:150ms]">{children}</div>}
      </div>
    </header>
  );
}
