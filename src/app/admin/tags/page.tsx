import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FIELDS, pickInitial } from "@/lib/admin/fields";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { DeleteEntityButton, EntityDialog } from "@/components/admin/row-actions";
import { FilterBar } from "@/components/admin/filter-bar";

export const metadata = { title: "Tags" };

export default async function TagsAdmin({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePage("tags.manage");
  const { q } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("tags").select("*, article_tags(count)").order("name").limit(500);
  if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
  const { data } = await query;
  const rows = (data ?? []) as (Record<string, unknown> & { id: string; name: string; slug: string; article_tags: { count: number }[] })[];
  return (
    <>
      <AdminPageTitle title="Tags" description="Fine-grained labels that connect related stories." actions={<EntityDialog entity="tags" id={null} title="New tag" fields={FIELDS.tags} initial={{}} />} />
      <FilterBar placeholder="Search tags" />
      <DataTable head={["Tag", "Slug", "Articles", ""]} empty={!rows.length && <TableEmpty>No tags found.</TableEmpty>}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td className="font-medium text-ink">#{r.name}</Td>
            <Td><Link href={`/tags/${r.slug}`} target="_blank" className="font-mono text-xs text-muted hover:text-brand">{r.slug}</Link></Td>
            <Td className="tabular-nums">{r.article_tags?.[0]?.count ?? 0}</Td>
            <Td className="text-right">
              <div className="flex justify-end gap-1">
                <EntityDialog entity="tags" id={r.id} title={`Edit #${r.name}`} fields={FIELDS.tags} initial={pickInitial(FIELDS.tags, r)} />
                <DeleteEntityButton entity="tags" id={r.id} name={r.name} />
              </div>
            </Td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
