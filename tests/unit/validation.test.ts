import { describe, expect, it } from "vitest";
import { commentSchema, inquirySchema, looksAutomated, subscribeSchema } from "@/lib/validation";
import { defaultSettings, parseSettings } from "@/lib/settings";
import { slugify, readingTime, safeUrl } from "@/lib/utils";
import { sniffImage } from "@/lib/image-meta";

describe("form validation", () => {
  it("requires consent for newsletter sign-ups", () => {
    expect(subscribeSchema.safeParse({ email: "a@b.co" }).success).toBe(false);
    const ok = subscribeSchema.safeParse({ email: " A@B.co ", consent: "on" });
    expect(ok.success && ok.data.email).toBe("a@b.co");
  });
  it("validates comments", () => {
    expect(commentSchema.safeParse({ article_id: "x", name: "A", email: "bad", content: "" }).success).toBe(false);
    expect(commentSchema.safeParse({ article_id: "6f1c2c5e-6d6a-4b8a-9a0e-2f3f1b4c5d6e", name: "Ann", email: "a@b.co", content: "Nice" }).success).toBe(true);
  });
  it("validates advertiser inquiry URLs", () => {
    const base = { company_name: "Acme", contact_person: "Sam", email: "s@acme.co", message: "We want to sponsor." };
    expect(inquirySchema.safeParse({ ...base, website: "acme" }).success).toBe(false);
    expect(inquirySchema.safeParse({ ...base, website: "https://acme.co" }).success).toBe(true);
  });
  it("flags honeypot and too-fast submissions", () => {
    expect(looksAutomated({ website_url: "spam" })).toBe(true);
    expect(looksAutomated({ started_at: Date.now() })).toBe(true);
    expect(looksAutomated({ started_at: Date.now() - 5000 })).toBe(false);
  });
});

describe("settings parsing", () => {
  it("falls back to defaults and drops invalid groups", () => {
    const s = parseSettings([{ key: "integrations", value: { ga4_measurement_id: "<script>" } }, { key: "hero", value: { headline: "Hello there world" } }]);
    expect(s.integrations).toEqual(defaultSettings.integrations);
    expect(s.hero.headline).toBe("Hello there world");
  });
});

describe("utils", () => {
  it("slugify", () => expect(slugify("  Héllo, Wörld! 2026 ")).toBe("hello-world-2026"));
  it("readingTime", () => expect(readingTime(450)).toBe(2));
  it("safeUrl", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("//evil.com")).toBeNull();
    expect(safeUrl("/about")).toBe("/about");
  });
});

describe("image sniffing", () => {
  it("detects PNG dimensions from bytes and rejects fakes", () => {
    const png = new Uint8Array(32);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    png.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 8);
    png.set([0, 0, 2, 0, 0, 0, 1, 0], 16); // 512 x 256
    expect(sniffImage(png)).toMatchObject({ mime: "image/png", width: 512, height: 256 });
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)></svg>........"))).toBeNull();
  });
});
