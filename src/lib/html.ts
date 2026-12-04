import sanitizeHtml from "sanitize-html";
import { parseDocument } from "htmlparser2";
import render from "dom-serializer";
import type { ChildNode, Element } from "domhandler";
import { slugify } from "@/lib/utils";

const EMBED_HOSTS = [
  "www.youtube.com",
  "youtube.com",
  "www.youtube-nocookie.com",
  "player.vimeo.com",
  "open.spotify.com",
  "www.loom.com",
  "codepen.io",
];

/** Rich-text allowlist for article bodies and CMS pages (Tiptap output). */
const articleOptions: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "mark", "a", "ul", "ol", "li",
    "blockquote", "pre", "code", "img", "figure", "figcaption", "hr", "br", "table", "thead", "tbody",
    "tr", "th", "td", "colgroup", "col", "aside", "div", "span", "iframe", "sup", "sub",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    img: ["src", "alt", "title", "width", "height", "loading", "data-caption"],
    iframe: ["src", "width", "height", "title", "allow", "allowfullscreen", "frameborder", "loading"],
    aside: ["class", "data-variant"],
    div: ["class", "data-type", "data-youtube-video"],
    code: ["class"],
    pre: ["class"],
    th: ["colspan", "rowspan", "colwidth", "style"],
    td: ["colspan", "rowspan", "colwidth", "style"],
    col: ["style"],
    ol: ["start"],
    span: ["class"],
    h2: ["id"], h3: ["id"], h4: ["id"],
  },
  allowedClasses: {
    aside: ["callout", "callout-info", "callout-tip", "callout-warning", "callout-note"],
    div: ["embed", "toc-placeholder"],
    code: [/^language-[a-z0-9-]+$/],
    pre: [/^language-[a-z0-9-]+$/],
    span: ["highlight"],
  },
  allowedStyles: { th: { "min-width": [/^\d+px$/] }, td: { "min-width": [/^\d+px$/] }, col: { width: [/^\d+px$/] } },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["http", "https"] },
  allowProtocolRelative: false,
  allowedIframeHostnames: EMBED_HOSTS,
  transformTags: {
    a: (tagName, attribs) => {
      const href = attribs.href ?? "";
      const external = /^https?:\/\//i.test(href);
      const rel = new Set((attribs.rel ?? "").split(/\s+/).filter(Boolean));
      if (external) {
        rel.add("noopener");
        rel.add("noreferrer");
      }
      return {
        tagName,
        attribs: {
          ...attribs,
          ...(external ? { target: "_blank" } : {}),
          ...(rel.size ? { rel: [...rel].filter((r) => ["noopener", "noreferrer", "nofollow", "sponsored", "ugc"].includes(r)).join(" ") } : {}),
        },
      };
    },
    img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
    iframe: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
  },
};

export function sanitizeRichText(html: string) {
  return sanitizeHtml(html ?? "", articleOptions);
}

/** Ads with custom HTML: no scripts, no event handlers, no forms. */
export function sanitizeAdHtml(html: string) {
  return sanitizeHtml(html ?? "", {
    allowedTags: ["div", "span", "p", "a", "img", "strong", "em", "br", "picture", "source", "h3", "h4", "small"],
    allowedAttributes: {
      a: ["href", "title", "rel", "target"],
      img: ["src", "alt", "width", "height", "loading"],
      source: ["srcset", "media", "type"],
      "*": ["class"],
    },
    allowedSchemes: ["https"],
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, target: "_blank", rel: "sponsored nofollow noopener noreferrer" },
      }),
    },
  });
}

/** Plain text for comments etc.: strips all markup. */
export function stripTags(html: string) {
  return sanitizeHtml(html ?? "", { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
}

export function htmlToText(html: string) {
  return stripTags(html.replace(/<\/(p|h[1-6]|li|blockquote|pre|figcaption)>/gi, " </$1> "));
}

export interface TocItem { id: string; text: string; level: 2 | 3 }

/**
 * Adds stable ids to h2/h3 headings, rewrites sponsored links and returns the
 * table of contents.  Expects already-sanitized HTML.
 */
export function prepareArticleHtml(html: string, opts: { sponsoredRel?: string | null } = {}) {
  const doc = parseDocument(html);
  const toc: TocItem[] = [];
  const used = new Map<string, number>();

  const walk = (nodes: ChildNode[]) => {
    for (const node of nodes) {
      if (node.type !== "tag") continue;
      const el = node as Element;
      if (el.name === "h2" || el.name === "h3") {
        const text = textOf(el).trim();
        if (text) {
          const base = slugify(text) || "section";
          const n = used.get(base) ?? 0;
          used.set(base, n + 1);
          const id = n ? `${base}-${n + 1}` : base;
          el.attribs.id = id;
          toc.push({ id, text, level: el.name === "h2" ? 2 : 3 });
        }
      }
      if (el.name === "a" && opts.sponsoredRel && /^https?:\/\//.test(el.attribs.href ?? "")) {
        const rel = new Set((el.attribs.rel ?? "").split(/\s+/).filter(Boolean));
        opts.sponsoredRel.split(/\s+/).forEach((r) => rel.add(r));
        el.attribs.rel = [...rel].join(" ");
      }
      if (el.children?.length) walk(el.children as ChildNode[]);
    }
  };
  walk(doc.children as ChildNode[]);

  const blocks = (doc.children as ChildNode[])
    .filter((n) => !(n.type === "text" && !(n as unknown as { data: string }).data.trim()))
    .map((n) => render(n, { encodeEntities: "utf8" }));

  return { html: blocks.join(""), blocks, toc };
}

function textOf(node: ChildNode): string {
  if (node.type === "text") return (node as unknown as { data: string }).data;
  if ("children" in node && Array.isArray((node as Element).children)) {
    return (node as Element).children.map((c) => textOf(c as ChildNode)).join("");
  }
  return "";
}

/**
 * Picks block indices for in-article ad slots: after the introduction (2nd
 * block), the midpoint and before the conclusion.  Returns -1 when an article
 * is too short for that slot.
 */
export function adInsertionPoints(blockCount: number) {
  const afterIntro = blockCount >= 4 ? 1 : -1;
  const middle = blockCount >= 8 ? Math.floor(blockCount / 2) : -1;
  const conclusion = blockCount >= 10 ? blockCount - 3 : -1;
  return { afterIntro, middle, conclusion };
}
