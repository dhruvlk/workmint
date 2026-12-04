"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Sticky header: transparent at the top, a soft frosted bar once you scroll. */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      className={cn(
        "chrome-hide sticky top-0 z-40 border-b transition-[background-color,border-color] duration-300",
        scrolled ? "border-border bg-[color-mix(in_oklab,var(--bg)_88%,transparent)] backdrop-blur-md" : "border-transparent bg-bg",
      )}
    >
      {children}
    </header>
  );
}
