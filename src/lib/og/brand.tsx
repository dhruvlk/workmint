import { readFile } from "node:fs/promises";
import { BRAND } from "@/lib/brand";

/** Instrument Serif for social images (Satori needs TTF/OTF, not WOFF2). */
export async function ogFonts() {
  const data = await readFile(new URL("../../fonts/instrument-serif-regular.ttf", import.meta.url));
  return [{ name: "Instrument Serif", data, weight: 400 as const, style: "normal" as const }];
}

/** The five official Workmint colours (social images can't read CSS variables). */
export const OG = BRAND;

/** The official Workmint lockup (light-background version) as a data URL Satori can draw. 5:1. */
export async function ogLogo() {
  const data = await readFile(new URL("./workmint-logo-on-light.png", import.meta.url));
  return `data:image/png;base64,${data.toString("base64")}`;
}

/** The lockup, sized by height only so it is never stretched. */
export function OgLogo({ src, height = 60 }: { src: string; height?: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- Satori (ImageResponse) needs a plain <img>
  return <img src={src} alt="Workmint" width={height * 5} height={height} style={{ width: height * 5, height }} />;
}
