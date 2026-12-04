import { describe, expect, it } from "vitest";
import { articleSchema } from "@/lib/admin/article-schema";

/** Exactly what the editor sends for a brand-new article (see admin/articles/[id]/page.tsx). */
const blank = {
  title: "", subtitle: "", slug: "", excerpt: "", content_html: "", content_json: null, cover_image_url: null,
  cover_image_alt: "", cover_image_caption: "", author_id: null, category_id: null, tag_ids: [], is_featured: false,
  is_editors_pick: false, is_trending: false, allow_comments: true, show_toc: true, seo_title: "", meta_description: "",
  focus_keyword: "", secondary_keywords: [], canonical_url: "", og_title: "", og_description: "", og_image_url: null,
  twitter_image_url: null, robots_index: true, robots_follow: true, schema_type: "BlogPosting" as const, new_tags: [],
};

describe("article schema", () => {
  it("accepts a typical new article", () => {
    const r = articleSchema.safeParse({ ...blank, title: "My first post", slug: "my-first-post", content_html: "<p>Hello</p>" });
    expect(r.success).toBe(true);
  });

  it("normalises a hand-typed slug instead of rejecting it", () => {
    const r = articleSchema.safeParse({ ...blank, title: "Hello", slug: "My Post Title!! " });
    expect(r.success && r.data.slug).toBe("my-post-title");
  });

  it("never leaves a trailing hyphen on a long slug", () => {
    const title = "word-".repeat(40) + "end";
    const r = articleSchema.safeParse({ ...blank, title: "Long one", slug: title });
    expect(r.success && r.data.slug.endsWith("-")).toBe(false);
  });

  it("accepts values the database returns as null and keys the editor omits", () => {
    const r = articleSchema.safeParse({ title: "Old article", subtitle: null, excerpt: null, content_html: null, slug: null, seo_title: null, canonical_url: null });
    expect(r.success).toBe(true);
  });

  it("accepts any well-formed id, including non-v4 ones", () => {
    const r = articleSchema.safeParse({ ...blank, title: "Ids", category_id: "00000000-0000-0000-0000-000000000001", tag_ids: ["00000000-0000-0000-0000-000000000002"] });
    expect(r.success).toBe(true);
  });

  it("trims long tags and keywords instead of failing", () => {
    const r = articleSchema.safeParse({ ...blank, title: "Tags", new_tags: ["x".repeat(90), "  "], secondary_keywords: ["k".repeat(80)] });
    expect(r.success && r.data.new_tags[0].length).toBe(60);
  });

  it("still rejects genuinely bad input with a clear field", () => {
    const r = articleSchema.safeParse({ ...blank, title: "Hi", canonical_url: "not a url" });
    expect(r.success).toBe(false);
    const fields = r.success ? [] : Object.keys(r.error.flatten().fieldErrors);
    expect(fields).toEqual(expect.arrayContaining(["title", "canonical_url"]));
  });
});
