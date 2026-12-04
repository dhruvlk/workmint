import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FIELDS } from "@/lib/admin/fields";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { DeleteEntityButton, EntityDialog } from "@/components/admin/row-actions";
import { FilterBar } from "@/components/admin/filter-bar";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Advertisers" };

export default async function AdvertisersAdmin({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  await requirePage("advertisers.manage");
  const { q, status } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("advertisers").select("id,company_name,contact_person,email,industry,status,ad_campaigns(count)").order("company_name");
  if (q) query = query.ilike("company_name", `%${q.replace(/[%_]/g, "")}%`);
  if (status) query = query.eq("status", status);
  const { data } = await query;
  const rows = (data ?? []) as { id: string; company_name: string; contact_person: string | null; email: string | null; industry: string | null; status: string; ad_campaigns: { count: number }[] }[];
  return (
    <>
      <AdminPageTitle title="Advertisers" description="Brands and businesses you work with." actions={<EntityDialog entity="advertisers" id={null} title="New advertiser" fields={FIELDS.advertisers} initial={{ status: "active" }} wide />} />
      <FilterBar placeholder="Search advertisers" filters={[{ name: "status", label: "Status", options: ["lead", "active", "paused", "inactive"].map((s) => ({ value: s, label: s })) }]} />
      <DataTable head={["Company", "Contact", "Industry", "Campaigns", "Status", ""]} empty={!rows.length && <TableEmpty>No advertisers yet. Convert an inquiry or add one manually.</TableEmpty>}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td><Link href={`/admin/advertisers/${r.id}`} className="font-medium text-ink hover:text-brand">{r.company_name}</Link></Td>
            <Td className="text-muted">{r.contact_person ?? "—"}{r.email && <span className="block text-xs">{r.email}</span>}</Td>
            <Td className="text-muted">{r.industry ?? "—"}</Td>
            <Td className="tabular-nums">{r.ad_campaigns?.[0]?.count ?? 0}</Td>
            <Td><Badge tone={r.status === "active" ? "success" : r.status === "lead" ? "brand" : "neutral"}>{r.status}</Badge></Td>
            <Td className="text-right"><DeleteEntityButton entity="advertisers" id={r.id} name={r.company_name} /></Td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
