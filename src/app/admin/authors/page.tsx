import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FIELDS, pickInitial, withOptions } from "@/lib/admin/fields";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { DeleteEntityButton, EntityDialog, FieldToggle } from "@/components/admin/row-actions";
import { AuthorAvatar } from "@/components/site/article-cards";

export const metadata = { title: "Authors" };

export default async function AuthorsAdmin() {
  await requirePage("authors.manage");
  const supabase = await createClient();
  const [{ data }, { data: profiles }] = await Promise.all([
    supabase.from("authors").select("*, articles(count)").order("name"),
    supabase.from("profiles").select("id,full_name,email").order("full_name"),
  ]);
  const rows = (data ?? []) as (Record<string, unknown> & { id: string; name: string; slug: string; avatar_url: string | null; designation: string | null; status: string; is_featured: boolean; is_sample: boolean; articles: { count: number }[] })[];
  const fields = withOptions(FIELDS.authors, { profile_id: (profiles ?? []).map((p) => ({ value: p.id, label: `${p.full_name ?? ""} <${p.email ?? ""}>` })) });
  return (
    <>
      <AdminPageTitle title="Authors" description="Public writer profiles. Link a profile to a staff account so Authors can manage their own work." actions={<EntityDialog entity="authors" id={null} title="New author" fields={fields} initial={{ status: "active", social_links: {} }} wide />} />
      <DataTable head={["Author", "Articles", "Featured", "Active", ""]} empty={!rows.length && <TableEmpty>No authors yet.</TableEmpty>}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td>
              <div className="flex items-center gap-3">
                <AuthorAvatar src={r.avatar_url} name={r.name} size={36} />
                <div>
                  <p className="font-medium text-ink">{r.name} {r.is_sample && <span className="text-[10px] uppercase tracking-wider text-subtle">sample</span>}</p>
                  <Link href={`/authors/${r.slug}`} target="_blank" className="text-xs text-muted hover:text-brand">{r.designation ?? `/authors/${r.slug}`}</Link>
                </div>
              </div>
            </Td>
            <Td className="tabular-nums">{r.articles?.[0]?.count ?? 0}</Td>
            <Td><FieldToggle entity="authors" id={r.id} field="is_featured" checked={r.is_featured} label={`Feature ${r.name}`} /></Td>
            <Td><FieldToggle entity="authors" id={r.id} field="status" checked={r.status === "active"} on="active" off="inactive" label={`Activate ${r.name}`} /></Td>
            <Td className="text-right">
              <div className="flex justify-end gap-1">
                <EntityDialog entity="authors" id={r.id} title={`Edit ${r.name}`} fields={fields} initial={pickInitial(FIELDS.authors, r)} wide />
                <DeleteEntityButton entity="authors" id={r.id} name={r.name} />
              </div>
            </Td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
