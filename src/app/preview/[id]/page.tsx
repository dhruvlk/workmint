import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { prepareArticleHtml, sanitizeRichText } from "@/lib/html";
import { formatDate } from "@/lib/utils";
import { CoverImage } from "@/components/site/cover-image";
import { TableOfContents } from "@/components/article/toc";

export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Staff-only draft preview.  Reads through the user's session, so RLS decides access. */
export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await getStaff();
  if (!staff) redirect("/login");
  const { id } = await params;
  const supabase = await createClient();
  const { data: a } = await supabase
    .from("articles")
    .select("*, category:categories(name), author:authors(name), sponsorship:sponsored_content(sponsor_name,disclosure_text,link_rel)")
    .eq("id", id)
    .maybeSingle();
  if (!a) notFound();
  const sponsorship = Array.isArray(a.sponsorship) ? a.sponsorship[0] : a.sponsorship;
  const { html, toc } = prepareArticleHtml(sanitizeRichText(a.content_html), { sponsoredRel: sponsorship?.link_rel });
  return (
    <main id="main" className="min-h-dvh bg-bg pb-24">
      <div className="sticky top-0 z-40 flex items-center justify-between gap-3 bg-warning-soft px-4 py-2 text-sm text-warning">
        <span><strong>Preview</strong> · status: {a.status} · not visible to the public unless published</span>
        <Link href={`/admin/articles/${a.id}`} className="font-medium underline">Back to editor</Link>
      </div>
      <article className="container-page pt-12">
        <div className="mx-auto max-w-[760px]">
          {a.category && <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-brand">{a.category.name}</p>}
          <h1 className="mt-3 font-display text-[2.4rem] leading-[1.1] tracking-[-0.025em] text-ink sm:text-[3rem]">{a.title}</h1>
          {a.subtitle && <p className="mt-4 font-display text-xl text-muted">{a.subtitle}</p>}
          <p className="mt-6 text-sm text-muted">{a.author?.name ?? "Workmint Editorial"} · {formatDate(a.published_at ?? a.updated_at)} · {a.reading_time} min read</p>
        </div>
        {a.cover_image_url && (
          <div className="relative mx-auto mt-10 aspect-[16/9] max-w-[1100px] overflow-hidden rounded-[1.5rem]"><CoverImage src={a.cover_image_url} alt={a.cover_image_alt} /></div>
        )}
        <div className="mx-auto mt-10 max-w-[760px]">
          {sponsorship && <p className="mb-8 rounded-2xl border border-border bg-surface p-4 text-sm">{sponsorship.disclosure_text.replaceAll("{sponsor}", sponsorship.sponsor_name)}</p>}
          {a.show_toc && <div className="mb-8"><TableOfContents items={toc} variant="inline" /></div>}
          <div className="article-body" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </article>
    </main>
  );
}
