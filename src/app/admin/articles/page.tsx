import Link from "next/link";
import { Eye, Plus } from "lucide-react";
import { requirePage, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { Pagination, parsePage } from "@/components/site/pagination";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDateTime, formatNumber } from "@/lib/utils";

export const metadata = { title: "Articles" };
const PER = 25;
const tone = { draft: "neutral", scheduled: "brand", published: "success", archived: "warning" } as const;

export default async function ArticlesAdmin({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; category?: string; author?: string; page?: string }> }) {
  const staff = await requirePage("articles.create", "articles.edit_any");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const supabase = await createClient();
  let q = supabase
    .from("articles")
    .select("id,title,slug,status,published_at,updated_at,view_count,is_featured,is_sample,category:categories(name),author:authors(name),sponsored:sponsored_content(id)", { count: "exact" })
    .order("updated_at", { ascending: false });
  if (sp.q) q = q.ilike("title", `%${sp.q.replace(/[%_]/g, "")}%`);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.category) q = q.eq("category_id", sp.category);
  if (sp.author) q = q.eq("author_id", sp.author);
  const [{ data, count }, { data: cats }, { data: authors }] = await Promise.all([
    q.range((page - 1) * PER, page * PER - 1),
    supabase.from("categories").select("id,name").order("name"),
    supabase.from("authors").select("id,name").order("name"),
  ]);
  const rows = (data ?? []) as unknown as { id: string; title: string; slug: string; status: keyof typeof tone; published_at: string | null; updated_at: string; view_count: number; is_featured: boolean; is_sample: boolean; category: { name: string } | null; author: { name: string } | null; sponsored: { id: string } | { id: string }[] | null }[];
  const qs = (p: number) => `/admin/articles?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([k, v]) => v && k !== "page")), page: String(p) } as Record<string, string>)}`;
  return (
    <>
      <AdminPageTitle
        title="Articles"
        description={can(staff, "articles.edit_any") ? "Every story on Workmint." : "Your stories. Editors review and publish submitted drafts."}
        actions={can(staff, "articles.create") && <Link href="/admin/articles/new" className={buttonVariants()}><Plus /> New article</Link>}
      />
      <FilterBar
        placeholder="Search titles"
        filters={[
          { name: "status", label: "Status", options: ["draft", "scheduled", "published", "archived"].map((s) => ({ value: s, label: s })) },
          { name: "category", label: "Category", options: (cats ?? []).map((c) => ({ value: c.id, label: c.name })) },
          { name: "author", label: "Author", options: (authors ?? []).map((a) => ({ value: a.id, label: a.name })) },
        ]}
      />
      <DataTable head={["Title", "Status", "Category", "Author", "Views", "Updated", ""]} empty={!rows.length && <TableEmpty>No articles match. <Link href="/admin/articles/new" className="text-brand">Write one →</Link></TableEmpty>}>
        {rows.map((r) => {
          const sponsored = Array.isArray(r.sponsored) ? r.sponsored.length > 0 : Boolean(r.sponsored);
          return (
            <tr key={r.id} className="hover:bg-surface-muted/40">
              <Td className="max-w-md">
                <Link href={`/admin/articles/${r.id}`} className="font-medium text-ink hover:text-brand">{r.title}</Link>
                <div className="mt-0.5 flex flex-wrap gap-1.5">
                  {r.is_featured && <Badge tone="brand">featured</Badge>}
                  {sponsored && <Badge tone="sponsored">sponsored</Badge>}
                  {r.is_sample && <Badge tone="outline">sample</Badge>}
                </div>
              </Td>
              <Td><Badge tone={tone[r.status]}>{r.status}</Badge>{r.status === "scheduled" && <p className="mt-1 text-[11px] text-muted">{formatDateTime(r.published_at)}</p>}</Td>
              <Td className="text-muted">{r.category?.name ?? "—"}</Td>
              <Td className="text-muted">{r.author?.name ?? "—"}</Td>
              <Td className="tabular-nums">{formatNumber(r.view_count)}</Td>
              <Td className="text-xs text-muted">{formatDateTime(r.updated_at)}</Td>
              <Td className="text-right">
                <a href={r.status === "published" ? `/articles/${r.slug}` : `/preview/${r.id}`} target="_blank" rel="noopener" className="inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-surface-muted hover:text-ink" aria-label={`View ${r.title}`}><Eye className="size-4" /></a>
              </Td>
            </tr>
          );
        })}
      </DataTable>
      <Pagination page={page} totalPages={Math.ceil((count ?? 0) / PER)} hrefFor={qs} />
    </>
  );
}
