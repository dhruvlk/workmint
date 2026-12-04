import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Official Workmint logo assets (derived from the originals in /public/logo, see /public/brand/README.md).
 *  - on-light: full lockup for light surfaces (white lettering recoloured to Midnight Navy)
 *  - on-dark:  full lockup exactly as supplied (white "WORK"), for navy / dark surfaces
 *  - icon:     the W-arrow emblem on its own, transparent
 * All are 5:1 (lockup) or 1:1 (icon) and are only ever scaled by height with width:auto, never stretched.
 */
export const LOGO = {
  onLight: "/brand/workmint-logo-on-light.png",
  onDark: "/brand/workmint-logo-on-dark.png",
  icon: "/brand/workmint-icon.png",
  width: 1200,
  height: 240,
} as const;

/** Icon-only emblem, for places where the full lockup does not fit. */
export function LogoMark({ className, alt = "" }: { className?: string; alt?: string }) {
  return <Image src={LOGO.icon} alt={alt} width={512} height={512} sizes="64px" className={cn("size-8 shrink-0 object-contain", className)} />;
}

/**
 * The full Workmint lockup.
 *  tone="auto"    → follows the reader's theme (navy lettering on light / sepia, white lettering in dark mode)
 *  tone="inverse" → always the white-lettering version, for navy surfaces (footer, admin sidebar)
 */
export function Logo({
  className,
  imgClassName = "h-[34px] sm:h-10",
  href = "/",
  siteName = "Workmint",
  tone = "auto",
  priority = false,
}: {
  className?: string;
  imgClassName?: string;
  href?: string;
  siteName?: string;
  tone?: "auto" | "inverse";
  priority?: boolean;
}) {
  const common = { width: LOGO.width, height: LOGO.height, sizes: "240px" } as const;
  const img = cn("w-auto max-w-none select-none", imgClassName);
  return (
    <Link href={href} className={cn("inline-flex shrink-0 items-center", className)} aria-label={`${siteName} home`}>
      {tone === "inverse" ? (
        <Image src={LOGO.onDark} alt={siteName} {...common} priority={priority} className={img} />
      ) : (
        <>
          <Image src={LOGO.onLight} alt={siteName} {...common} priority={priority} className={cn(img, "dark:hidden")} />
          <Image src={LOGO.onDark} alt="" aria-hidden {...common} className={cn(img, "hidden dark:block")} />
        </>
      )}
    </Link>
  );
}
