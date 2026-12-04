"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { can, requireAction } from "@/lib/auth";
import { logActivity } from "@/lib/admin/activity";
import { fail, handleError, type ActionResult } from "@/lib/admin/result";
import { htmlToText, sanitizeRichText } from "@/lib/html";
import { readingTime, slugify, wordCount } from "@/lib/utils";

import { articleSchema, FIELD_LABELS, type ArticlePayload } from "@/lib/admin/article-schema";

export type { ArticlePayload };

/** Validation failure that says exactly which field is wrong and why. */
function invalid(error: z.ZodError) {
  const errors = z.flattenError(error).fieldErrors as Record<string, string[]>;
  const parts = Object.entries(errors).map(([k, v]) => `${FIELD_LABELS[k] ?? k}: ${v?.[0] ?? "invalid"}`);
  return fail(parts.length ? `Please fix — ${parts.join(" · ")}` : "Please check the article fields.", errors);
}

function refresh(slug?: string | null) {
  revalidatePath("/admin/articles");
  revalidatePath("/", "layout");
  if (slug) revalidatePath(`/articles/${slug}`);
}

export async function saveArticleAction(
  id: string | null,
  payload: ArticlePayload,
  opts: { autosave?: boolean } = {},
): Promise<ActionResult<{ id: string; slug: string; updated_at: string }>> {
  try {
    const { staff, supabase } = await requireAction("articles.create", "articles.edit_own", "articles.edit_any");
    const parsed = articleSchema.safeParse(payload);
    if (!parsed.success) return invalid(parsed.error);
    const d = parsed.data;

    const html = sanitizeRichText(d.content_html);
    const text = htmlToText(html);
    const words = wordCount(text);
    const json = d.content_json && JSON.stringify(d.content_json).length < 2_000_000 ? d.content_json : null;
    const slug = d.slug || slugify(d.title) || `article-${Date.now()}`;

    let current: { id: string; status: string; slug: string } | null = null;
    if (id) {
      z.guid().parse(id);
      const { data } = await supabase.from("articles").select("id,status,slug").eq("id", id).maybeSingle();
      if (!data) return fail("Article not found or you don’t have access to it.");
      current = data;
    }

    // Autosaves of live articles never touch the published version — they only snapshot a revision.
    if (opts.autosave && current && current.status !== "draft") {
      const { error } = await supabase.from("article_revisions").insert({ article_id: current.id, kind: "autosave", title: d.title, content_html: html, content_json: json, created_by: staff.id });
      if (error) throw new Error(error.message);
      return { ok: true, message: "Autosaved as a revision.", data: { id: current.id, slug: current.slug, updated_at: new Date().toISOString() } };
    }

    // Tags: create any new ones, then resolve ids.
    const tagIds = new Set(d.tag_ids);
    for (const name of d.new_tags) {
      const tslug = slugify(name);
      if (!tslug) continue;
      const { data: existing } = await supabase.from("tags").select("id").eq("slug", tslug).maybeSingle();
      if (existing) tagIds.add(existing.id);
      else {
        const { data: created, error } = await supabase.from("tags").insert({ name, slug: tslug }).select("id").single();
        if (error) throw new Error(error.message);
        tagIds.add(created.id);
      }
    }

    // Authors may only attribute work to their own author profile.
    let authorId = d.author_id;
    if (!can(staff, "articles.edit_any")) {
      const { data: own } = await supabase.from("authors").select("id").eq("profile_id", staff.id).maybeSingle();
      authorId = own?.id ?? null;
    }

    const row = {
      title: d.title, subtitle: d.subtitle, slug, excerpt: d.excerpt, content_html: html, content_json: json, content_text: text,
      word_count: words, reading_time: readingTime(words), cover_image_url: d.cover_image_url, cover_image_alt: d.cover_image_alt,
      cover_image_caption: d.cover_image_caption, author_id: authorId, category_id: d.category_id, allow_comments: d.allow_comments,
      show_toc: d.show_toc, seo_title: d.seo_title, meta_description: d.meta_description, focus_keyword: d.focus_keyword,
      secondary_keywords: d.secondary_keywords, canonical_url: d.canonical_url, og_title: d.og_title, og_description: d.og_description,
      og_image_url: d.og_image_url, twitter_image_url: d.twitter_image_url, robots_index: d.robots_index, robots_follow: d.robots_follow,
      schema_type: d.schema_type,
      // Editorial flags are an editor decision.
      ...(can(staff, "articles.edit_any") ? { is_featured: d.is_featured, is_editors_pick: d.is_editors_pick, is_trending: d.is_trending } : {}),
    };

    let saved: { id: string; slug: string; updated_at: string; status: string };
    if (current) {
      const { data, error } = await supabase.from("articles").update(row).eq("id", current.id).select("id,slug,updated_at,status").single();
      if (error) throw new Error(error.message);
      saved = data;
    } else {
      const { data, error } = await supabase.from("articles").insert({ ...row, status: "draft" }).select("id,slug,updated_at,status").single();
      if (error) throw new Error(error.message);
      saved = data;
    }

    const { error: delErr } = await supabase.from("article_tags").delete().eq("article_id", saved.id);
    if (delErr) throw new Error(delErr.message);
    if (tagIds.size) {
      const { error } = await supabase.from("article_tags").insert([...tagIds].map((t) => ({ article_id: saved.id, tag_id: t })));
      if (error) throw new Error(error.message);
    }

    if (!opts.autosave) {
      await supabase.from("article_revisions").insert({ article_id: saved.id, kind: "manual", title: d.title, content_html: html, content_json: json, created_by: staff.id });
      await logActivity(supabase, staff, current ? "update" : "create", "article", saved.id, `${current ? "updated" : "created"} article “${d.title}”`);
    }
    if (saved.status !== "draft") refresh(saved.slug);
    else revalidatePath("/admin/articles");
    if (current && current.slug !== saved.slug && current.status !== "draft") revalidatePath(`/articles/${current.slug}`);
    return { ok: true, message: opts.autosave ? "Autosaved." : "Saved.", data: { id: saved.id, slug: saved.slug, updated_at: saved.updated_at } };
  } catch (e) {
    return handleError(e);
  }
}

export async function setArticleStatusAction(
  id: string,
  op: "publish" | "unpublish" | "schedule" | "archive",
  when?: string,
): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("articles.publish");
    z.guid().parse(id);
    const { data: a } = await supabase.from("articles").select("id,title,slug,status,published_at").eq("id", id).single();
    if (!a) return fail("Article not found.");
    let patch: Record<string, unknown>;
    if (op === "publish") {
      patch = { status: "published", published_at: a.status === "published" && a.published_at ? a.published_at : new Date().toISOString() };
    } else if (op === "schedule") {
      const d = new Date(when ?? "");
      if (Number.isNaN(d.getTime()) || d.getTime() < Date.now() + 60_000) return fail("Choose a publish time at least one minute in the future.");
      patch = { status: "scheduled", published_at: d.toISOString() };
    } else if (op === "unpublish") {
      patch = { status: "draft", published_at: null };
    } else {
      patch = { status: "archived" };
    }
    const { error } = await supabase.from("articles").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    if (op === "publish") {
      const { data: latest } = await supabase.from("articles").select("title,content_html,content_json").eq("id", id).single();
      if (latest) await supabase.from("article_revisions").insert({ article_id: id, kind: "publish", title: latest.title, content_html: latest.content_html, content_json: latest.content_json, created_by: staff.id });
    }
    const verb = { publish: "published", unpublish: "unpublished", schedule: `scheduled for ${when}`, archive: "archived" }[op];
    await logActivity(supabase, staff, op, "article", id, `${verb} “${a.title}”`);
    refresh(a.slug);
    return { ok: true, message: `Article ${op === "schedule" ? "scheduled" : verb}.` };
  } catch (e) {
    return handleError(e);
  }
}

export async function duplicateArticleAction(id: string): Promise<ActionResult<{ id: string }>> {
  try {
    const { staff, supabase } = await requireAction("articles.create");
    z.guid().parse(id);
    const { data: a } = await supabase.from("articles").select("*, article_tags(tag_id)").eq("id", id).single();
    if (!a) return fail("Article not found.");
    const {
      id: _id, created_at: _c, updated_at: _u, search_vector: _s, view_count: _v, published_at: _p, status: _st,
      created_by: _cb, updated_by: _ub, is_sample: _is, article_tags, ...rest
    } = a as Record<string, unknown> & { article_tags: { tag_id: string }[] };
    void [_id, _c, _u, _s, _v, _p, _st, _cb, _ub, _is];
    const copy = { ...rest, title: `${a.title} (copy)`, slug: `${a.slug}-copy-${Date.now().toString(36)}`.slice(0, 96), status: "draft", is_featured: false };
    const { data, error } = await supabase.from("articles").insert(copy).select("id").single();
    if (error) throw new Error(error.message);
    if (article_tags?.length) await supabase.from("article_tags").insert(article_tags.map((t) => ({ article_id: data.id, tag_id: t.tag_id })));
    await logActivity(supabase, staff, "duplicate", "article", data.id, `duplicated “${a.title}”`);
    revalidatePath("/admin/articles");
    return { ok: true, message: "Duplicated as a new draft.", data: { id: data.id } };
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteArticleAction(id: string): Promise<ActionResult> {
  try {
    const { staff, supabase } = await requireAction("articles.delete", "articles.edit_own");
    z.guid().parse(id);
    const { data: a } = await supabase.from("articles").select("title,slug,status").eq("id", id).maybeSingle();
    if (!a) return fail("Article not found.");
    const { error, count } = await supabase.from("articles").delete({ count: "exact" }).eq("id", id);
    if (error) throw new Error(error.message);
    if (!count) return fail("You can only delete your own drafts. Ask an editor to delete published work.");
    await logActivity(supabase, staff, "delete", "article", id, `deleted article “${a.title}”`);
    refresh(a.slug);
    return { ok: true, message: "Article deleted." };
  } catch (e) {
    return handleError(e);
  }
}

export async function getRevisionAction(revisionId: string): Promise<ActionResult<{ title: string; content_html: string; content_json: unknown }>> {
  try {
    const { supabase } = await requireAction("articles.create", "articles.edit_own", "articles.edit_any");
    z.guid().parse(revisionId);
    const { data, error } = await supabase.from("article_revisions").select("title,content_html,content_json").eq("id", revisionId).single();
    if (error) throw new Error(error.message);
    return { ok: true, message: "Loaded.", data };
  } catch (e) {
    return handleError(e);
  }
}
