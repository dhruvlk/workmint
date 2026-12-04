import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FIELDS, pickInitial, withOptions } from "@/lib/admin/fields";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { DeleteEntityButton, EntityDialog, FieldToggle, MoveButtons } from "@/components/admin/row-actions";

export const metadata = { title: "Categories" };

export default async function CategoriesAdmin() {
  await requirePage("categories.manage");
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("*, articles(count)").order("sort_order").order("name");
  const rows = (data ?? []) as (Record<string, unknown> & { id: string; name: string; slug: string; status: string; parent_id: string | null; is_sample: boolean; articles: { count: number }[] })[];
  const fields = (excludeId?: string) =>
    withOptions(FIELDS.categories, { parent_id: rows.filter((r) => r.id !== excludeId).map((r) => ({ value: r.id, label: r.name })) });
  const byId = new Map(rows.map((r) => [r.id, r.name]));

  return (
    <>
      <AdminPageTitle
        title="Categories"
        description="Organise stories into topics. Inactive categories are hidden from the public site."
        actions={<EntityDialog entity="categories" id={null} title="New category" fields={fields()} initial={{ status: "active", sort_order: (rows.length + 1) * 10 }} wide />}
      />
      <DataTable head={["Order", "Name", "Parent", "Articles", "Active", ""]} empty={!rows.length && <TableEmpty>No categories yet.</TableEmpty>}>
        {rows.map((r) => (
          <tr key={r.id} className="hover:bg-surface-muted/40">
            <Td className="w-24"><MoveButtons entity="categories" id={r.id} /></Td>
            <Td>
              <p className="font-medium text-ink">{r.name} {r.is_sample && <span className="ml-1 text-[10px] uppercase tracking-wider text-subtle">sample</span>}</p>
              <Link href={`/category/${r.slug}`} target="_blank" className="font-mono text-xs text-muted hover:text-brand">/category/{r.slug}</Link>
            </Td>
            <Td className="text-muted">{r.parent_id ? byId.get(r.parent_id) : "—"}</Td>
            <Td className="tabular-nums">{r.articles?.[0]?.count ?? 0}</Td>
            <Td><FieldToggle entity="categories" id={r.id} field="status" checked={r.status === "active"} on="active" off="inactive" label={`Toggle ${r.name}`} /></Td>
            <Td className="text-right">
              <div className="flex justify-end gap-1">
                <EntityDialog entity="categories" id={r.id} title={`Edit ${r.name}`} fields={fields(r.id)} initial={pickInitial(FIELDS.categories, r)} wide />
                <DeleteEntityButton entity="categories" id={r.id} name={r.name} />
              </div>
            </Td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
