import { describe, expect, it } from "vitest";
import { adInsertionPoints, htmlToText, prepareArticleHtml, sanitizeAdHtml, sanitizeRichText, stripTags } from "@/lib/html";

describe("sanitizeRichText", () => {
  it("removes scripts, event handlers and javascript: URLs", () => {
    const out = sanitizeRichText(`<p onclick="x()">Hi<script>alert(1)</script></p><a href="javascript:alert(1)">x</a><img src="x" onerror="y()">`);
    expect(out).not.toMatch(/script|onclick|onerror|javascript:/i);
    expect(out).toContain("<p>Hi</p>");
  });
  it("keeps editorial markup", () => {
    const html = `<h2>T</h2><blockquote><p>q</p></blockquote><pre><code class="language-ts">x</code></pre><ul><li>a</li></ul><aside class="callout callout-tip" data-variant="tip"><p>n</p></aside>`;
    const out = sanitizeRichText(html);
    for (const tag of ["<h2>", "<blockquote>", "<pre>", 'class="language-ts"', "<ul>", 'class="callout callout-tip"']) expect(out).toContain(tag);
  });
  it("only allows iframes from approved hosts", () => {
    expect(sanitizeRichText(`<iframe src="https://evil.example/x"></iframe>`)).not.toContain("evil.example");
    expect(sanitizeRichText(`<iframe src="https://www.youtube-nocookie.com/embed/abc"></iframe>`)).toContain("youtube-nocookie.com");
  });
  it("adds noopener to external links", () => {
    expect(sanitizeRichText(`<a href="https://example.com">x</a>`)).toMatch(/rel="noopener noreferrer"/);
  });
});

describe("sanitizeAdHtml", () => {
  it("strips scripts, styles and forces sponsored rel", () => {
    const out = sanitizeAdHtml(`<div style="x"><a href="https://brand.example">Go</a><script>bad()</script><form><input></form></div>`);
    expect(out).not.toMatch(/script|style=|<form|<input/);
    expect(out).toContain('rel="sponsored nofollow noopener noreferrer"');
  });
  it("rejects non-https links", () => {
    expect(sanitizeAdHtml(`<a href="http://x.example">x</a>`)).not.toContain("http://x.example");
  });
});

describe("prepareArticleHtml", () => {
  it("adds unique heading ids and builds a TOC", () => {
    const { html, toc, blocks } = prepareArticleHtml("<h2>Intro</h2><p>a</p><h3>Detail</h3><h2>Intro</h2>");
    expect(toc).toEqual([
      { id: "intro", text: "Intro", level: 2 },
      { id: "detail", text: "Detail", level: 3 },
      { id: "intro-2", text: "Intro", level: 2 },
    ]);
    expect(html).toContain('id="intro-2"');
    expect(blocks).toHaveLength(4);
  });
  it("adds sponsored rel to outbound links", () => {
    const { html } = prepareArticleHtml(`<p><a href="https://brand.example" rel="noopener">b</a></p>`, { sponsoredRel: "sponsored nofollow" });
    expect(html).toMatch(/rel="noopener sponsored nofollow"/);
  });
});

describe("helpers", () => {
  it("stripTags and htmlToText", () => {
    expect(stripTags("<b>Hello</b> <i>world</i>")).toBe("Hello world");
    expect(htmlToText("<p>One</p><p>Two</p>")).toBe("One Two");
  });
  it("ad insertion points scale with length", () => {
    expect(adInsertionPoints(3)).toEqual({ afterIntro: -1, middle: -1, conclusion: -1 });
    expect(adInsertionPoints(12)).toEqual({ afterIntro: 1, middle: 6, conclusion: 9 });
  });
});
