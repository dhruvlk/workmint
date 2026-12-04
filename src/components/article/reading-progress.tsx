"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * A 2px Bright Aqua line across the top of the viewport that tracks progress
 * through the article body (not the whole page). Scrubbed by ScrollTrigger,
 * so it never fights the user's own scrolling.
 */
export function ReadingProgress({ target = "#article-body" }: { target?: string }) {
  const bar = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const el = document.querySelector(target);
    if (!el || !bar.current) return;
    gsap.set(bar.current, { scaleX: 0 });
    gsap.to(bar.current, {
      scaleX: 1,
      ease: "none",
      scrollTrigger: { trigger: el, start: "top 72px", end: "bottom bottom", scrub: 0.3 },
    });
  }, [target]);
  return <div ref={bar} aria-hidden className="fixed inset-x-0 top-0 z-[45] h-[3px] origin-left scale-x-0 bg-brand-fill" />;
}
