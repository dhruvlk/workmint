import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminPageTitle } from "@/components/admin/page-title";
import { StatCard } from "@/components/admin/stat-card";
import { HBarChart, TrafficChart } from "@/components/admin/charts";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/site/empty-state";
import { cn, formatNumber } from "@/lib/utils";

export const metadata = { title: "Analytics" };
const daysAgoIso = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
const RANGES = [7, 30, 90, 365] as const;

export default async function AnalyticsAdmin({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requirePage("analytics.view");
  const { days: dp } = await searchParams;
  const days = RANGES.find((d) => String(d) === dp) ?? 30;
  const since = daysAgoIso(days);
  const supabase = await createClient();
  const [series, top, paths, events, ads, campaigns] = await Promise.all([
    supabase.rpc("admin_traffic_series", { p_days: days }),
    supabase.rpc("admin_top_articles", { p_days: days, p_limit: 10 }),
    supabase.rpc("admin_top_paths", { p_days: days, p_limit: 15 }),
    supabase.from("analytics_events").select("event_type,properties").gte("created_at", since).in("event_type", ["share", "bookmark", "search"]).limit(10000),
    supabase.rpc("admin_ad_performance", { p_days: days }),
    supabase.from("newsletter_campaigns").select("sent_count,open_count,click_count").eq("status", "sent").gte("sent_at", since),
  ]);
  const s = ((series.data ?? []) as { day: string; views: number; visitors: number }[]).map((r) => ({ ...r, views: Number(r.views), visitors: Number(r.visitors) }));
  const views = s.reduce((a, r) => a + r.views, 0);
  const visitors = s.reduce((a, r) => a + r.visitors, 0);
  const ev = (events.data ?? []) as { event_type: string; properties: Record<string, string> }[];
  const shares = ev.filter((e) => e.event_type === "share");
  const byNetwork = Object.entries(shares.reduce<Record<string, number>>((a, e) => { const n = e.properties?.network ?? "other"; a[n] = (a[n] ?? 0) + 1; return a; }, {})).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  const adRows = (ads.data ?? []) as { impressions: number; clicks: number }[];
  const adI = adRows.reduce((a, r) => a + Number(r.impressions), 0);
  const adC = adRows.reduce((a, r) => a + Number(r.clicks), 0);
  const nl = (campaigns.data ?? []).reduce((a, c) => ({ sent: a.sent + c.sent_count, opens: a.opens + c.open_count, clicks: a.clicks + c.click_count }), { sent: 0, opens: 0, clicks: 0 });
  const topRows = (top.data ?? []) as { article_id: string; title: string; slug: string; views: number; visitors: number }[];

  return (
    <>
      <AdminPageTitle
        title="Analytics"
        description="Privacy-friendly, first-party measurement: no cookies, daily-rotating hashes, bots excluded, only aggregates stored."
        actions={<div className="flex rounded-full border border-border bg-surface-muted p-1">{RANGES.map((d) => <Link key={d} href={`/admin/analytics?days=${d}`} className={cn("rounded-full px-3 py-1 text-xs font-medium", d === days ? "bg-surface text-ink shadow" : "text-muted")}>{d === 365 ? "1 year" : `${d} days`}</Link>)}</div>}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Page views" value={views} />
        <StatCard label="Daily unique visitors (sum)" value={visitors} hint="Visitors are counted once per day" />
        <StatCard label="Shares · bookmarks" value={`${formatNumber(shares.length)} · ${formatNumber(ev.filter((e) => e.event_type === "bookmark").length)}`} />
        <StatCard label="Ad CTR" value={adI ? `${((adC / adI) * 100).toFixed(2)}%` : "—"} hint={`${formatNumber(adI)} impressions · ${formatNumber(adC)} clicks`} />
      </div>
      <Card className="mt-6">
        <CardHeader><div><CardTitle>Traffic</CardTitle><CardDescription>Daily page views and unique visitors</CardDescription></div></CardHeader>
        <CardContent>{views ? <TrafficChart data={s} /> : <EmptyState title="No traffic in this period" description="Data appears once readers visit published pages." className="py-10" />}</CardContent>
      </Card>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><div><CardTitle>Top articles</CardTitle><CardDescription>By page views</CardDescription></div></CardHeader>
          <CardContent>{topRows.length ? <HBarChart data={topRows.map((t) => ({ name: t.title, value: Number(t.views) }))} label="Page views" /> : <p className="py-10 text-center text-sm text-muted">No article views yet.</p>}</CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>Shares by network</CardTitle><CardDescription>From the article share menu</CardDescription></div></CardHeader>
          <CardContent>{byNetwork.length ? <HBarChart data={byNetwork} label="Shares" /> : <p className="py-10 text-center text-sm text-muted">No shares recorded yet.</p>}</CardContent>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-ink">Top pages</h2>
          <DataTable head={["Path", "Views", "Visitors"]} empty={!(paths.data ?? []).length && <TableEmpty>No pages recorded.</TableEmpty>}>
            {((paths.data ?? []) as { path: string; views: number; visitors: number }[]).map((p) => (
              <tr key={p.path}><Td className="font-mono text-xs"><a href={p.path} target="_blank" rel="noopener" className="hover:text-brand">{p.path}</a></Td><Td className="tabular-nums">{formatNumber(Number(p.views))}</Td><Td className="tabular-nums">{formatNumber(Number(p.visitors))}</Td></tr>
            ))}
          </DataTable>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ink">Newsletter · this period</h2>
          <div className="grid gap-3">
            <StatCard label="Emails delivered" value={nl.sent} />
            <StatCard label="Open rate (approx.)" value={nl.sent ? `${((nl.opens / nl.sent) * 100).toFixed(1)}%` : "—"} />
            <StatCard label="Click rate" value={nl.sent ? `${((nl.clicks / nl.sent) * 100).toFixed(1)}%` : "—"} />
          </div>
        </div>
      </div>
    </>
  );
}
