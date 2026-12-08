"use client";

import Link from "next/link";
import { useState } from "react";
import { useSitePathname } from "@/lib/hooks/use-site-pathname";
import { AnimatePresence, motion } from "motion/react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Menu, X } from "lucide-react";
import type { NavItem } from "@/lib/data/types";
import { cn } from "@/lib/utils";

export function MobileNav({ items, categories }: { items: NavItem[]; categories: { name: string; slug: string; count?: number }[] }) {
  const [open, setOpen] = useState(false);
  const pathname = useSitePathname();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger
        className="inline-flex size-10 items-center justify-center rounded-full text-ink transition hover:bg-surface-muted lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-5" />
      </DialogPrimitive.Trigger>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-wm-navy/45 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content asChild forceMount>
              <motion.div
                className="fixed inset-y-0 right-0 z-50 flex w-[min(88vw,380px)] flex-col overflow-hidden bg-bg shadow-[var(--shadow-lg)]"
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "tween", duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="flex items-center justify-between border-b border-border px-5 py-4">
                  <DialogPrimitive.Title className="kicker text-muted">Menu</DialogPrimitive.Title>
                  <DialogPrimitive.Description className="sr-only">Site navigation</DialogPrimitive.Description>
                  <DialogPrimitive.Close className="rounded-full p-2 hover:bg-surface-muted" aria-label="Close menu">
                    <X className="size-5" />
                  </DialogPrimitive.Close>
                </div>
                <nav className="flex-1 overflow-y-auto px-5 py-4" aria-label="Mobile">
                  <ul className="divide-y divide-border">
                    {items.map((item, i) => (
                      <motion.li key={item.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 + i * 0.03 }}>
                        <Link
                          href={item.href}
                          onClick={() => setOpen(false)}
                          className={cn(
                            "display flex items-center justify-between py-3.5 text-[1.75rem] text-ink transition-colors hover:text-brand",
                            (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)) && "italic",
                          )}
                        >
                          {item.label}
                        </Link>
                      </motion.li>
                    ))}
                  </ul>
                  {categories.length > 0 && (
                    <div className="mt-6 border-t border-border pt-5">
                      <p className="kicker text-muted">Topics</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {categories.map((c) => (
                          <Link
                            key={c.slug}
                            href={`/category/${c.slug}`}
                            onClick={() => setOpen(false)}
                            className="rounded-full border border-border px-3 py-1.5 text-[13px] text-ink-soft transition-colors hover:border-ink hover:text-ink"
                          >
                            {c.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </nav>
                <div className="border-t border-border px-5 py-5">
                  <p className="font-serif text-[15px] leading-snug text-muted">Good reads, delivered once a week.</p>
                  <Link href="/#newsletter" onClick={() => setOpen(false)} className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-full bg-brand-strong text-[14px] font-medium text-brand-contrast">Subscribe</Link>
                </div>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
