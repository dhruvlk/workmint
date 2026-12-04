import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminPageTitle } from "@/components/admin/page-title";
import { StatCard } from "@/components/admin/stat-card";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { HBarChart } from "@/components/admin/charts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn, formatNumber } from "@/lib/utils";
import { serverSecretConfigured } from "@/lib/security";

export const metadata = { title: "Ad performance" };
const RANGES = [7, 30, 90] as const;
const ctr = (c: number, i: number) => (i ? `${((c / i) * 100).toFixed(2)}%` : "—");

export default async function AdsOverview({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requirePage("ads.manage");
  const { days: daysParam } = await searchParams;
  const days = RANGES.find((d) => String(d) === daysParam) ?? 30;
  const supabase = await createClient();
  const [{ data: perf }, { data: campaigns }, { data: lifetime }] = await Promise.all([
    supabase.rpc("admin_ad_performance", { p_days: days }),
    supabase.from("ad_campaigns").select("id,name,status,impressions_target,clicks_target,start_at,end_at,advertiser:advertisers(company_name),advertisements(id)").in("status", ["active", "paused"]).order("start_at", { ascending: false }),
    supabase.from("ad_stats_daily").select("advertisement_id,impressions,clicks"),
  ]);
  const rows = (perf ?? []) as { advertisement_id: string; ad_name: string; campaign_name: string | null; placement_key: string; impressions: number; clicks: number }[];
  const totalI = rows.reduce((s, r) => s + Number(r.impressions), 0);
  const totalC = rows.reduce((s, r) => s + Number(r.clicks), 0);
  const byPlacement = Object.values(rows.reduce<Record<string, { name: string; i: number; c: number }>>((acc, r) => {
    acc[r.placement_key] ??= { name: r.placement_key, i: 0, c: 0 };
    acc[r.placement_key].i += Number(r.impressions);
    acc[r.placement_key].c += Number(r.clicks);
    return acc;
  }, {})).sort((a, b) => b.i - a.i);
  const lifetimeByAd = new Map<string, { i: number; c: number }>();
  for (const s of (lifetime ?? []) as { advertisement_id: string; impressions: number; clicks: number }[]) {
    const cur = lifetimeByAd.get(s.advertisement_id) ?? { i: 0, c: 0 };
    cur.i += s.impressions; cur.c += s.clicks;
    lifetimeByAd.set(s.advertisement_id, cur);
  }
  const pacing = ((campaigns ?? []) as unknown as { id: string; name: string; status: string; impressions_target: number | null; clicks_target: number | null; advertiser: { company_name: string } | null; advertisements: { id: string }[] }[]).map((c) => {
    const t = c.advertisements.reduce((acc, a) => { const l = lifetimeByAd.get(a.id); return { i: acc.i + (l?.i ?? 0), c: acc.c + (l?.c ?? 0) }; }, { i: 0, c: 0 });
    return { ...c, delivered: t };
  });

  return (
    <>
      <AdminPageTitle
        title="Ad performance"
        description="Viewable impressions (≥50% on screen for 1s) and clicks, deduplicated per visitor per day with known bots excluded."
        actions={
          <div className="flex rounded-full border border-border bg-surface-muted p-1">
            {RANGES.map((d) => (
              <Link key={d} href={`/admin/ads?days=${d}`} className={cn("rounded-full px-3 py-1 text-xs font-medium", d === days ? "bg-surface text-ink shadow" : "text-muted")}>{d} days</Link>
            ))}
          </div>
        }
      />
      {!serverSecretConfigured() && <p className="mb-6 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">Tracking is disabled until WORKMINT_SERVER_SECRET is configured — no impressions or clicks are being recorded.</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={`Impressions · ${days}d`} value={totalI} />
        <StatCard label={`Clicks · ${days}d`} value={totalC} />
        <StatCard label="Click-through rate" value={ctr(totalC, totalI)} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><div><CardTitle>Impressions by placement</CardTitle><CardDescription>Which slots deliver the most views</CardDescription></div></CardHeader>
          <CardContent>{byPlacement.length ? <HBarChart data={byPlacement.map((p) => ({ name: p.name, value: p.i }))} label="Impressions" /> : <p className="py-10 text-center text-sm text-muted">No impressions recorded in this period.</p>}</CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>Campaign delivery</CardTitle><CardDescription>Lifetime delivery against targets</CardDescription></div></CardHeader>
          <CardContent className="space-y-5">
            {pacing.length ? pacing.map((c) => {
              const pct = c.impressions_target ? Math.min(100, (c.delivered.i / c.impressions_target) * 100) : null;
              return (
                <div key={c.id}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <Link href={`/admin/ads/campaigns/${c.id}`} className="font-medium text-ink hover:text-brand">{c.name}</Link>
                    <span className="text-xs text-muted">{c.advertiser?.company_name ?? "House"} · {c.status}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted"><div className="h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${pct ?? 0}%` }} /></div>
                  <p className="mt-1 text-xs text-muted">{formatNumber(c.delivered.i)} impressions{c.impressions_target ? ` of ${formatNumber(c.impressions_target)} (${pct!.toFixed(0)}%)` : ""} · {formatNumber(c.delivered.c)} clicks{c.clicks_target ? ` of ${formatNumber(c.clicks_target)}` : ""}</p>
                </div>
              );
            }) : <p className="py-10 text-center text-sm text-muted">No active or paused campaigns.</p>}
          </CardContent>
        </Card>
      </div>

      <h2 className="mb-3 mt-10 text-sm font-semibold text-ink">Creative performance · {days} days</h2>
      <DataTable head={["Creative", "Campaign", "Placement", "Impressions", "Clicks", "CTR"]} empty={!rows.length && <TableEmpty>No tracked events in this period.</TableEmpty>}>
        {rows.map((r) => (
          <tr key={`${r.advertisement_id}-${r.placement_key}`}>
            <Td className="font-medium text-ink">{r.ad_name}</Td>
            <Td className="text-muted">{r.campaign_name ?? "—"}</Td>
            <Td className="font-mono text-xs">{r.placement_key}</Td>
            <Td className="tabular-nums">{formatNumber(Number(r.impressions))}</Td>
            <Td className="tabular-nums">{formatNumber(Number(r.clicks))}</Td>
            <Td className="tabular-nums">{ctr(Number(r.clicks), Number(r.impressions))}</Td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
