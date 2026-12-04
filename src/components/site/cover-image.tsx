import Image from "next/image";
import { cn } from "@/lib/utils";

/** Next/Image wrapper: optimises raster images, passes SVG through untouched. */
export function CoverImage({
  src, alt, className, sizes = "(max-width: 768px) 100vw, 50vw", priority = false, fill = true,
}: { src?: string | null; alt?: string | null; className?: string; sizes?: string; priority?: boolean; fill?: boolean }) {
  if (!src) {
    return (
      <div className={cn("absolute inset-0 flex items-center justify-center bg-surface-muted", className)} aria-hidden>
        <svg viewBox="0 0 32 32" className="size-10 text-border-strong"><path d="M9 23C9 14.5 14.6 9 23 9c0 8.5-5.6 14-14 14Z" fill="currentColor" /></svg>
      </div>
    );
  }
  const isSvg = /\.svg(\?|$)/i.test(src);
  return (
    <Image
      src={src}
      alt={alt ?? ""}
      fill={fill}
      sizes={sizes}
      priority={priority}
      unoptimized={isSvg}
      className={cn("object-cover", className)}
    />
  );
}
