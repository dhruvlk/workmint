import { notFound } from "next/navigation";
import { requirePage, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { ArticleEditor, type EditorArticle } from "@/components/admin/article-editor";

export const metadata = { title: "Edit article" };

export default async function ArticleEditPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requirePage("articles.create", "articles.edit_any", "articles.edit_own");
  const { id } = await params;
  const isNew = id === "new";
  const supabase = await createClient();
  const [articleRes, { data: cats }, { data: authors }, { data: tags }, revisionsRes, { data: ownAuthor }] = await Promise.all([
    isNew ? Promise.resolve({ data: null }) : supabase.from("articles").select("*, article_tags(tag_id)").eq("id", id).maybeSingle(),
    supabase.from("categories").select("id,name").order("name"),
    supabase.from("authors").select("id,name").eq("status", "active").order("name"),
    supabase.from("tags").select("id,name").order("name").limit(1000),
    isNew ? Promise.resolve({ data: [] }) : supabase.from("article_revisions").select("id,kind,title,created_at,author:profiles(full_name)").eq("article_id", id).order("created_at", { ascending: false }).limit(30),
    supabase.from("authors").select("id").eq("profile_id", staff.id).maybeSingle(),
  ]);
  const a = articleRes.data as (Record<string, unknown> & { article_tags: { tag_id: string }[] }) | null;
  if (!isNew && !a) notFound();

  const initial: EditorArticle = a
    ? {
        id: a.id as string, status: a.status as EditorArticle["status"], published_at: a.published_at as string | null, updated_at: a.updated_at as string,
        title: a.title as string, subtitle: a.subtitle as string | null, slug: a.slug as string, excerpt: a.excerpt as string | null,
        content_html: a.content_html as string, content_json: a.content_json, cover_image_url: a.cover_image_url as string | null,
        cover_image_alt: a.cover_image_alt as string | null, cover_image_caption: a.cover_image_caption as string | null,
        author_id: a.author_id as string | null, category_id: a.category_id as string | null, tag_ids: a.article_tags.map((t) => t.tag_id),
        is_featured: a.is_featured as boolean, is_editors_pick: a.is_editors_pick as boolean, is_trending: a.is_trending as boolean,
        allow_comments: a.allow_comments as boolean, show_toc: a.show_toc as boolean, seo_title: a.seo_title as string | null,
        meta_description: a.meta_description as string | null, focus_keyword: a.focus_keyword as string | null,
        secondary_keywords: (a.secondary_keywords as string[]) ?? [], canonical_url: a.canonical_url as string | null,
        og_title: a.og_title as string | null, og_description: a.og_description as string | null, og_image_url: a.og_image_url as string | null,
        twitter_image_url: a.twitter_image_url as string | null, robots_index: a.robots_index as boolean, robots_follow: a.robots_follow as boolean,
        schema_type: a.schema_type as EditorArticle["schema_type"],
      }
    : {
        id: null, status: "draft", published_at: null, updated_at: null, title: "", subtitle: "", slug: "", excerpt: "", content_html: "",
        content_json: null, cover_image_url: null, cover_image_alt: "", cover_image_caption: "", author_id: ownAuthor?.id ?? null, category_id: null,
        tag_ids: [], is_featured: false, is_editors_pick: false, is_trending: false, allow_comments: true, show_toc: true, seo_title: "",
        meta_description: "", focus_keyword: "", secondary_keywords: [], canonical_url: "", og_title: "", og_description: "", og_image_url: null,
        twitter_image_url: null, robots_index: true, robots_follow: true, schema_type: "BlogPosting",
      };

  return (
    <ArticleEditor
      initial={initial}
      categories={(cats ?? []).map((c) => ({ value: c.id, label: c.name }))}
      authors={(authors ?? []).map((c) => ({ value: c.id, label: c.name }))}
      tags={(tags ?? []).map((c) => ({ value: c.id, label: c.name }))}
      revisions={((revisionsRes.data ?? []) as unknown as { id: string; kind: string; title: string; created_at: string; author: { full_name: string | null } | null }[]).map((r) => ({ id: r.id, kind: r.kind, title: r.title, created_at: r.created_at, author: r.author?.full_name ?? null }))}
      canPublish={can(staff, "articles.publish")}
      canDelete={can(staff, "articles.delete")}
      canEditFlags={can(staff, "articles.edit_any")}
      siteUrl={publicEnv.siteUrl}
    />
  );
}
