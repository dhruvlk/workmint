import { afterEach, describe, expect, it, vi } from "vitest";

const KEYS = ["NEXT_PUBLIC_SITE_URL", "VERCEL_ENV", "VERCEL_PROJECT_PRODUCTION_URL"] as const;
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

async function load(env: Partial<Record<(typeof KEYS)[number], string>>) {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, env);
  vi.resetModules();
  return import("@/lib/seo");
}

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("site URL used for canonicals and social images", () => {
  it("uses NEXT_PUBLIC_SITE_URL when it is a real domain", async () => {
    const { siteUrl } = await load({ NEXT_PUBLIC_SITE_URL: "https://workmint.com/", VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "workmint.vercel.app" });
    expect(siteUrl()).toBe("https://workmint.com");
  });

  it("never publishes localhost from a production deployment", async () => {
    const { siteUrl } = await load({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000", VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "workmint.com" });
    expect(siteUrl()).toBe("https://workmint.com");
  });

  it("falls back to Vercel's production domain when the variable is missing", async () => {
    const { siteUrl } = await load({ VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "workmint.com" });
    expect(siteUrl()).toBe("https://workmint.com");
  });

  it("keeps localhost for local development", async () => {
    const { siteUrl } = await load({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" });
    expect(siteUrl()).toBe("http://localhost:3000");
  });

  it("lets the Admin → SEO canonical base URL win", async () => {
    const { siteUrl } = await load({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" });
    expect(siteUrl({ canonical_base_url: "https://www.workmint.com/" })).toBe("https://www.workmint.com");
  });
});

describe("default social image", () => {
  it("is the official 1200×630 file, as an absolute URL on the canonical domain", async () => {
    const { DEFAULT_OG_IMAGE, absoluteUrl, defaultOgImagePath } = await load({ NEXT_PUBLIC_SITE_URL: "https://workmint.com" });
    expect(DEFAULT_OG_IMAGE).toMatchObject({ url: "/og/workmint-og-image.png", width: 1200, height: 630 });
    expect(absoluteUrl(defaultOgImagePath(null))).toBe("https://workmint.com/og/workmint-og-image.png");
  });

  it("ignores the retired /opengraph-image route but respects a custom Admin → SEO image", async () => {
    const { defaultOgImagePath } = await load({});
    expect(defaultOgImagePath({ default_og_image: "/opengraph-image" })).toBe("/og/workmint-og-image.png");
    expect(defaultOgImagePath({ default_og_image: "/uploads/custom.png" })).toBe("/uploads/custom.png");
  });
});
