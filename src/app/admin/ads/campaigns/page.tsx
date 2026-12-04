import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FIELDS, withOptions } from "@/lib/admin/fields";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { DeleteEntityButton, EntityDialog } from "@/components/admin/row-actions";
import { FilterBar } from "@/components/admin/filter-bar";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Campaigns" };
const STATUSES = ["draft", "active", "paused", "completed", "archived"];

export default async function CampaignsAdmin({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; new?: string; advertiser?: string }> }) {
  await requirePage("ads.manage");
  const sp = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("ad_campaigns").select("id,name,status,pricing_model,budget,currency,start_at,end_at,advertiser:advertisers(id,company_name),advertisements(count)").order("created_at", { ascending: false });
  if (sp.q) query = query.ilike("name", `%${sp.q.replace(/[%_]/g, "")}%`);
  if (sp.status) query = query.eq("status", sp.status);
  const [{ data }, { data: advertisers }] = await Promise.all([query, supabase.from("advertisers").select("id,company_name").order("company_name")]);
  const rows = (data ?? []) as unknown as { id: string; name: string; status: string; pricing_model: string; budget: number | null; currency: string; start_at: string | null; end_at: string | null; advertiser: { id: string; company_name: string } | null; advertisements: { count: number }[] }[];
  const fields = withOptions(FIELDS.ad_campaigns, { advertiser_id: (advertisers ?? []).map((a) => ({ value: a.id, label: a.company_name })) });
  return (
    <>
      <AdminPageTitle
        title="Campaigns"
        description="Each campaign groups creatives for an advertiser with dates, targets and budget."
        actions={<EntityDialog entity="ad_campaigns" id={null} title="New campaign" fields={fields} initial={{ status: "draft", pricing_model: "flat", currency: "USD", advertiser_id: sp.advertiser ?? null }} wide defaultOpen={sp.new === "1"} />}
      />
      <FilterBar placeholder="Search campaigns" filters={[{ name: "status", label: "Status", options: STATUSES.map((s) => ({ value: s, label: s })) }]} />
      <DataTable head={["Campaign", "Advertiser", "Creatives", "Budget", "Schedule", "Status", ""]} empty={!rows.length && <TableEmpty>No campaigns yet.</TableEmpty>}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td><Link href={`/admin/ads/campaigns/${r.id}`} className="font-medium text-ink hover:text-brand">{r.name}</Link></Td>
            <Td className="text-muted">{r.advertiser ? <Link href={`/admin/advertisers/${r.advertiser.id}`} className="hover:text-brand">{r.advertiser.company_name}</Link> : "House"}</Td>
            <Td className="tabular-nums">{r.advertisements?.[0]?.count ?? 0}</Td>
            <Td className="text-muted">{r.budget != null ? `${r.currency} ${Number(r.budget).toLocaleString()} · ${r.pricing_model.toUpperCase()}` : "—"}</Td>
            <Td className="text-xs text-muted">{formatDate(r.start_at) || "now"} → {formatDate(r.end_at) || "open"}</Td>
            <Td><Badge tone={r.status === "active" ? "success" : r.status === "paused" ? "warning" : "neutral"}>{r.status}</Badge></Td>
            <Td className="text-right"><DeleteEntityButton entity="ad_campaigns" id={r.id} name={r.name} /></Td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
