"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Accessible horizontal gallery: native scroll-snap, arrow buttons, drag to scroll. */
export function HScroller({ children, label, className, controlsClassName }: { children: React.ReactNode; label: string; className?: string; controlsClassName?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    el?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const by = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className={className}>
      <div className={cn("mb-5 flex gap-2", controlsClassName)}>
        {[-1, 1].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => by(d as 1 | -1)}
            disabled={d === -1 ? edge.start : edge.end}
            aria-label={d === -1 ? `Previous ${label}` : `Next ${label}`}
            className="group flex size-9 items-center justify-center rounded-full border border-border-strong text-ink transition-colors hover:border-ink disabled:opacity-30 disabled:hover:border-border-strong"
          >
            {d === -1 ? <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" /> : <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />}
          </button>
        ))}
      </div>
      <div
        ref={ref}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-6 overflow-x-auto scroll-smooth px-5 pb-4 sm:scroll-px-8 [scrollbar-width:none] sm:-mx-8 sm:px-8 xl:-mx-10 xl:px-10 xl:scroll-px-10 [&::-webkit-scrollbar]:hidden"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") return;
          drag.current = { x: e.clientX, left: ref.current!.scrollLeft, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          if (Math.abs(dx) > 4) d.moved = true;
          ref.current!.scrollLeft = d.left - dx;
        }}
        onPointerUp={() => setTimeout(() => (drag.current = null), 0)}
        onPointerLeave={() => (drag.current = null)}
        onClickCapture={(e) => {
          if (drag.current?.moved) e.preventDefault();
        }}
      >
        {children}
      </div>
    </div>
  );
}
