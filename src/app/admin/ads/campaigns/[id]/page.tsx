import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FIELDS, pickInitial, withOptions } from "@/lib/admin/fields";
import { AdminPageTitle } from "@/components/admin/page-title";
import { EntityForm } from "@/components/admin/entity-form";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { DeleteEntityButton, EntityDialog, FieldToggle } from "@/components/admin/row-actions";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/lib/utils";

export default async function CampaignDetail({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("ads.manage");
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: campaign }, { data: ads }, { data: advertisers }, { data: placements }] = await Promise.all([
    supabase.from("ad_campaigns").select("*").eq("id", id).maybeSingle(),
    supabase.from("advertisements").select("*, ad_assignments(placement_id), ad_stats_daily(impressions,clicks)").eq("campaign_id", id).order("created_at"),
    supabase.from("advertisers").select("id,company_name").order("company_name"),
    supabase.from("ad_placements").select("id,name,key,is_active").order("sort_order"),
  ]);
  if (!campaign) notFound();
  const campaignFields = withOptions(FIELDS.ad_campaigns, { advertiser_id: (advertisers ?? []).map((a) => ({ value: a.id, label: a.company_name })) });
  const adFields = withOptions(FIELDS.advertisements, { placement_ids: (placements ?? []).map((p) => ({ value: p.id, label: `${p.name}${p.is_active ? "" : " (inactive)"}` })) });
  const placementName = new Map((placements ?? []).map((p) => [p.id, p.key]));
  const rows = (ads ?? []) as (Record<string, unknown> & { id: string; name: string; ad_type: string; is_active: boolean; ad_assignments: { placement_id: string }[]; ad_stats_daily: { impressions: number; clicks: number }[] })[];

  return (
    <>
      <AdminPageTitle title={campaign.name} description="Campaign settings and creatives. Creatives serve only while the campaign is Active and within its dates." />
      <div className="grid gap-8 2xl:grid-cols-5">
        <div className="2xl:col-span-2">
          <EntityForm entity="ad_campaigns" id={campaign.id} fields={campaignFields} initial={pickInitial(FIELDS.ad_campaigns, campaign)} />
        </div>
        <div className="2xl:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Creatives</h2>
            <EntityDialog entity="advertisements" id={null} title="New creative" fields={adFields} initial={{ ad_type: "image", weight: 1, is_active: true, placement_ids: [] }} extra={{ campaign_id: campaign.id }} wide />
          </div>
          <DataTable head={["Creative", "Type", "Placements", "Impr.", "Clicks", "Active", ""]} empty={!rows.length && <TableEmpty>No creatives yet — add one to start serving.</TableEmpty>}>
            {rows.map((r) => {
              const imp = r.ad_stats_daily.reduce((s, x) => s + x.impressions, 0);
              const clk = r.ad_stats_daily.reduce((s, x) => s + x.clicks, 0);
              const placementIds = r.ad_assignments.map((a) => a.placement_id);
              return (
                <tr key={r.id}>
                  <Td className="font-medium text-ink">{r.name}</Td>
                  <Td><Badge tone="outline">{r.ad_type.replace("_", " ")}</Badge></Td>
                  <Td className="max-w-48 text-xs text-muted">{placementIds.map((p) => placementName.get(p)).join(", ") || <span className="text-warning">none assigned</span>}</Td>
                  <Td className="tabular-nums">{formatNumber(imp)}</Td>
                  <Td className="tabular-nums">{formatNumber(clk)}</Td>
                  <Td><FieldToggle entity="advertisements" id={r.id} field="is_active" checked={r.is_active} label={`Activate ${r.name}`} /></Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1">
                      <EntityDialog entity="advertisements" id={r.id} title={`Edit ${r.name}`} fields={adFields} initial={{ ...pickInitial(FIELDS.advertisements, r), placement_ids: placementIds }} wide />
                      <DeleteEntityButton entity="advertisements" id={r.id} name={r.name} />
                    </div>
                  </Td>
                </tr>
              );
            })}
          </DataTable>
        </div>
      </div>
    </>
  );
}
