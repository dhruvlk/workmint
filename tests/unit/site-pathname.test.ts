import { describe, expect, it } from "vitest";
import { normalizePathname } from "@/lib/hooks/use-site-pathname";

describe("normalizePathname (homepage hydration fix)", () => {
  it("treats Vercel's /index render of the homepage as /", () => {
    expect(normalizePathname("/index")).toBe("/");
    expect(normalizePathname("/index/")).toBe("/");
    expect(normalizePathname(null)).toBe("/");
  });
  it("leaves every other path alone", () => {
    for (const p of ["/", "/latest", "/articles/index-funds", "/category/technology", "/indexed"]) {
      expect(normalizePathname(p)).toBe(p);
    }
  });
});
