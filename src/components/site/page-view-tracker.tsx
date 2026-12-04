"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Cookieless first-party page-view beacon (deduplicated server-side). */
export function PageViewTracker({ articleId, skipArticles = false }: { articleId?: string; skipArticles?: boolean }) {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || last.current === pathname) return;
    if (skipArticles && pathname.startsWith("/articles/")) return;
    if (navigator.webdriver) return;
    last.current = pathname;
    const body = JSON.stringify({ path: pathname, articleId: articleId ?? null, referrer: document.referrer || null });
    const t = setTimeout(() => {
      try {
        if (!navigator.sendBeacon?.("/api/track/view", new Blob([body], { type: "application/json" }))) {
          fetch("/api/track/view", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
        }
      } catch {}
    }, 800);
    return () => clearTimeout(t);
  }, [pathname, articleId, skipArticles]);

  return null;
}
