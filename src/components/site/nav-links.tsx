"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useSitePathname } from "@/lib/hooks/use-site-pathname";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ChevronDown } from "lucide-react";
import type { NavItem } from "@/lib/data/types";
import { cn } from "@/lib/utils";

/** Quiet primary navigation: sans labels, a sliding hairline under the active item. */
export function NavLinks({ items, categories }: { items: NavItem[]; categories: { name: string; slug: string; count: number }[] }) {
  const pathname = useSitePathname();
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const show = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hide = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 140);
  };

  return (
    <nav aria-label="Primary" className="hidden flex-1 justify-center lg:flex">
      <ul className="flex items-center gap-1">
        {items.map((item) => {
          const active = isActive(item.href);
          const hasMenu = item.href === "/categories" && categories.length > 0;
          return (
            <li key={item.id} className="relative" onMouseEnter={hasMenu ? show : undefined} onMouseLeave={hasMenu ? hide : undefined}>
              <Link
                href={item.href}
                target={item.open_in_new_tab ? "_blank" : undefined}
                rel={item.open_in_new_tab ? "noopener noreferrer" : undefined}
                aria-current={active ? "page" : undefined}
                aria-expanded={hasMenu ? open : undefined}
                aria-haspopup={hasMenu ? "true" : undefined}
                onFocus={hasMenu ? show : undefined}
                onBlur={hasMenu ? hide : undefined}
                className={cn(
                  "relative inline-flex items-center gap-1 px-3 py-2 text-[14px] transition-colors duration-200",
                  active ? "font-medium text-ink" : "text-muted hover:text-ink",
                )}
              >
                {item.label}
                {hasMenu && <ChevronDown className={cn("size-3.5 opacity-60 transition-transform duration-300", open && "rotate-180")} />}
                {active && (
                  <motion.span layoutId="nav-underline" className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-brand-fill" transition={{ type: "spring", stiffness: 420, damping: 38 }} />
                )}
              </Link>
              {hasMenu && (
                <AnimatePresence>
                  {open && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute left-1/2 top-full z-50 w-[30rem] -translate-x-1/2 pt-3"
                      onMouseEnter={show}
                      onMouseLeave={hide}
                    >
                      <div className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-2 shadow-[var(--shadow-lg)]">
                        <ul className="grid grid-cols-2">
                          {categories.slice(0, 12).map((c) => (
                            <li key={c.slug}>
                              <Link
                                href={`/category/${c.slug}`}
                                onClick={() => setOpen(false)}
                                className="flex items-baseline justify-between gap-3 rounded-md px-3 py-2 text-[14px] text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink"
                              >
                                <span>{c.name}</span>
                                <span className="text-[12px] tabular-nums text-subtle">{c.count}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                        <Link
                          href="/categories"
                          onClick={() => setOpen(false)}
                          className="group mt-1 flex items-center justify-between border-t border-border px-3 pb-1.5 pt-3 text-[13px] font-medium text-ink"
                        >
                          All topics
                          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
