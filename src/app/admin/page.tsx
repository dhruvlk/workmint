import Link from "next/link";
import {
  AlertTriangle, BadgeDollarSign, CalendarClock, Eye, FilePen, FileText, Handshake, Megaphone, MessageSquare, Plus, Send, UserRound, Users,
} from "lucide-react";
import { requirePage, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { serverSecretConfigured } from "@/lib/security";
import { isEmailConfigured } from "@/lib/server-env";
import { AdminPageTitle } from "@/components/admin/page-title";
import { StatCard } from "@/components/admin/stat-card";
import { TrafficChart } from "@/components/admin/charts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/site/empty-state";
import { formatDateTime, formatNumber } from "@/lib/utils";

type Counts = Record<string, number>;

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const staff = await requirePage("dashboard.view");
  const { denied } = await searchParams;
  const supabase = await createClient();
  const canWrite = can(staff, "articles.create");

  const canAds = can(staff, "ads.manage");
  const [countsRes, seriesRes, topRes, activityRes, myDraftsRes, recentRes, adPerfRes, campaignsRes] = await Promise.all([
    supabase.rpc("admin_dashboard_counts"),
    supabase.rpc("admin_traffic_series", { p_days: 30 }),
    supabase.rpc("admin_top_articles", { p_days: 30, p_limit: 6 }),
    can(staff, "activity.view")
      ? supabase.from("activity_logs").select("id,action,entity_type,summary,created_at,actor:profiles(full_name)").order("created_at", { ascending: false }).limit(8)
      : Promise.resolve({ data: [] as never[] }),
    canWrite
      ? supabase.from("articles").select("id,title,status,updated_at,published_at").in("status", ["draft", "scheduled"]).order("updated_at", { ascending: false }).limit(6)
      : Promise.resolve({ data: [] as never[] }),
    supabase.from("articles").select("id,title,slug,published_at,reading_time").eq("status", "published").order("published_at", { ascending: false }).limit(5),
    canAds ? supabase.rpc("admin_ad_performance", { p_days: 30 }) : Promise.resolve({ data: [] as never[] }),
    canAds
      ? supabase.from("ad_campaigns").select("id,name,status,end_at,advertiser:advertisers(company_name)").eq("status", "active").order("end_at", { ascending: true, nullsFirst: false }).limit(5)
      : Promise.resolve({ data: [] as never[] }),
  ]);

  const c = (countsRes.data ?? {}) as Counts;
  const series = ((seriesRes.data ?? []) as { day: string; views: number; visitors: number }[]).map((r) => ({ ...r, views: Number(r.views), visitors: Number(r.visitors) }));
  const hasTraffic = series.some((s) => s.views > 0);
  const top = (topRes.data ?? []) as { article_id: string; title: string; slug: string; views: number; visitors: number }[];
  const activity = (activityRes.data ?? []) as unknown as { id: string; action: string; entity_type: string; summary: string; created_at: string; actor: { full_name: string } | null }[];
  const drafts = (myDraftsRes.data ?? []) as { id: string; title: string; status: string; updated_at: string; published_at: string | null }[];
  const recent = (recentRes.data ?? []) as { id: string; title: string; slug: string; published_at: string | null; reading_time: number }[];
  const perf = (adPerfRes.data ?? []) as { campaign_name: string | null; impressions: number; clicks: number }[];
  const byCampaign = new Map<string, { impressions: number; clicks: number }>();
  for (const r of perf) {
    const key = r.campaign_name ?? "No campaign";
    const cur = byCampaign.get(key) ?? { impressions: 0, clicks: 0 };
    cur.impressions += Number(r.impressions);
    cur.clicks += Number(r.clicks);
    byCampaign.set(key, cur);
  }
  const campaignPerf = [...byCampaign.entries()].sort((x, y) => y[1].impressions - x[1].impressions).slice(0, 5);
  const totalImpr = campaignPerf.reduce((n, [, v]) => n + v.impressions, 0);
  const totalClicks = campaignPerf.reduce((n, [, v]) => n + v.clicks, 0);
  const activeCampaigns = (campaignsRes.data ?? []) as unknown as { id: string; name: string; end_at: string | null; advertiser: { company_name: string } | null }[];

  const warnings: string[] = [];
  if (can(staff, "settings.manage")) {
    if (!serverSecretConfigured()) warnings.push("WORKMINT_SERVER_SECRET is not set — public forms, comments and analytics tracking are disabled.");
    if (!isEmailConfigured()) warnings.push("Email (Resend) is not configured — newsletters and confirmation emails won’t be sent.");
  }

  return (
    <>
      <AdminPageTitle
        title={`Good to see you, ${staff.name.split(" ")[0]}.`}
        description="Here’s what’s happening across Workmint. All figures come straight from your database."
        actions={canWrite && (
          <Link href="/admin/articles/new" className="inline-flex h-9 items-center gap-2 rounded-full bg-brand-strong px-4 text-sm font-medium text-brand-contrast transition-opacity hover:bg-brand-strong-hover">
            <Plus className="size-4" /> New article
          </Link>
        )}
      />

      {denied && (
        <p role="alert" className="mb-6 rounded-[var(--radius-card)] bg-warning-soft px-4 py-3 text-sm text-warning">You don’t have permission to open that section.</p>
      )}
      {warnings.length > 0 && (
        <div className="mb-6 rounded-[var(--radius-card)] border border-[color-mix(in_oklab,var(--warning)_40%,var(--border))] bg-warning-soft/60 p-4">
          {warnings.map((w) => (
            <p key={w} className="flex items-start gap-2 text-sm text-ink"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" /> {w}</p>
          ))}
          <Link href="/admin/system" className="mt-2 inline-block text-sm font-medium text-ink underline decoration-border-strong underline-offset-4">Open system status →</Link>
        </div>
      )}

      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Published articles" value={c.articles_published ?? 0} hint={`${c.articles_total ?? 0} total`} icon={FileText} href={can(staff, "articles.edit_any") ? "/admin/articles?status=published" : undefined} />
        <StatCard label="Drafts" value={c.articles_draft ?? 0} hint={`${c.articles_scheduled ?? 0} scheduled`} icon={FilePen} href={canWrite ? "/admin/articles?status=draft" : undefined} />
        <StatCard label="Page views (30 days)" value={c.views_30d ?? 0} hint={`${formatNumber(c.views_total ?? 0)} all time`} icon={Eye} />
        <StatCard label="Unique visitors (30 days)" value={c.visitors_30d ?? 0} hint={`${formatNumber(c.visitors_total ?? 0)} daily-unique all time`} icon={UserRound} />
        <StatCard label="Active subscribers" value={c.subscribers ?? 0} icon={Users} href={can(staff, "subscribers.manage") ? "/admin/subscribers" : undefined} />
        <StatCard label="Active authors" value={c.authors ?? 0} icon={UserRound} href={can(staff, "authors.manage") ? "/admin/authors" : undefined} />
        <StatCard label="Active ads" value={c.ads_active ?? 0} hint={`${c.campaigns_active ?? 0} active campaigns`} icon={Megaphone} href={can(staff, "ads.manage") ? "/admin/ads" : undefined} />
        <StatCard label="Sponsored articles live" value={c.sponsored_active ?? 0} icon={BadgeDollarSign} href={can(staff, "sponsored.manage") ? "/admin/sponsored" : undefined} />
      </section>

      {(c.comments_pending || c.inquiries_new || c.messages_new) ? (
        <section aria-label="Needs attention" className="mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:grid-cols-3 sm:gap-4">
          {can(staff, "comments.moderate") && <StatCard tone={c.comments_pending ? "attention" : "default"} label="Comments awaiting moderation" value={c.comments_pending ?? 0} icon={MessageSquare} href="/admin/comments?status=pending" />}
          {can(staff, "advertisers.manage") && <StatCard tone={c.inquiries_new ? "attention" : "default"} label="New advertiser inquiries" value={c.inquiries_new ?? 0} icon={Handshake} href="/admin/inquiries" />}
          {can(staff, "contact.manage") && <StatCard tone={c.messages_new ? "attention" : "default"} label="New messages" value={c.messages_new ?? 0} icon={Send} href="/admin/messages" />}
        </section>
      ) : null}

      <div className="mt-8 grid gap-6 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader>
            <div><CardTitle>Monthly traffic</CardTitle><CardDescription>First-party, cookieless, bot-filtered page views over the last 30 days.</CardDescription></div>
          </CardHeader>
          <CardContent>
            {hasTraffic ? <TrafficChart data={series} /> : (
              <EmptyState icon={Eye} title="No traffic recorded yet" description="Views appear here as soon as real visitors read your published pages (requires WORKMINT_SERVER_SECRET)." className="py-10" />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>Top articles · 30 days</CardTitle><CardDescription>By page views</CardDescription></div></CardHeader>
          <CardContent className="p-0">
            {top.length ? (
              <ol className="divide-y divide-border">
                {top.map((t, i) => (
                  <li key={t.article_id} className="flex items-center gap-3 px-5 py-3">
                    <span className="w-5 text-[13px] tabular-nums text-subtle">{i + 1}</span>
                    <Link href={`/articles/${t.slug}`} target="_blank" className="min-w-0 flex-1 truncate text-sm text-ink hover:text-brand">{t.title}</Link>
                    <span className="text-sm tabular-nums text-muted">{formatNumber(Number(t.views))}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="px-5 py-8 text-center text-sm text-muted">No article views yet.</p>}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div><CardTitle>Recently published</CardTitle><CardDescription>The latest stories live on the site</CardDescription></div>
            <Link href="/admin/articles?status=published" className="text-[13px] text-muted hover:text-ink">All articles</Link>
          </CardHeader>
          <CardContent className="p-0">
            {recent.length ? (
              <ul className="divide-y divide-border">
                {recent.map((r) => (
                  <li key={r.id}>
                    <Link href={`/admin/articles/${r.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-muted/60">
                      <span className="min-w-0 flex-1 truncate text-sm text-ink">{r.title}</span>
                      <span className="hidden text-xs text-subtle sm:inline">{r.reading_time} min</span>
                      <span className="text-xs tabular-nums text-subtle">{r.published_at ? formatDateTime(r.published_at) : ""}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="px-5 py-8 text-center text-sm text-muted">Nothing published yet.</p>}
          </CardContent>
        </Card>
        {canAds && (
          <Card>
            <CardHeader>
              <div><CardTitle>Campaign overview · 30 days</CardTitle><CardDescription>Impressions and clicks recorded by the ad server</CardDescription></div>
              <Link href="/admin/ads/campaigns" className="text-[13px] text-muted hover:text-ink">Campaigns</Link>
            </CardHeader>
            <CardContent className="p-0">
              <dl className="grid grid-cols-3 divide-x divide-border border-b border-border">
                <div className="px-5 py-3"><dt className="text-xs text-muted">Active campaigns</dt><dd className="mt-1 text-lg font-semibold tabular-nums text-ink">{formatNumber(c.campaigns_active ?? 0)}</dd></div>
                <div className="px-5 py-3"><dt className="text-xs text-muted">Impressions</dt><dd className="mt-1 text-lg font-semibold tabular-nums text-ink">{formatNumber(totalImpr)}</dd></div>
                <div className="px-5 py-3"><dt className="text-xs text-muted">Click-through</dt><dd className="mt-1 text-lg font-semibold tabular-nums text-ink">{totalImpr ? `${((totalClicks / totalImpr) * 100).toFixed(2)}%` : "—"}</dd></div>
              </dl>
              {campaignPerf.length ? (
                <ul className="divide-y divide-border">
                  {campaignPerf.map(([name, v]) => (
                    <li key={name} className="flex items-center gap-3 px-5 py-3 text-sm">
                      <span className="min-w-0 flex-1 truncate text-ink">{name}</span>
                      <span className="tabular-nums text-muted">{formatNumber(v.impressions)} views</span>
                      <span className="w-20 text-right tabular-nums text-muted">{formatNumber(v.clicks)} clicks</span>
                    </li>
                  ))}
                </ul>
              ) : activeCampaigns.length ? (
                <ul className="divide-y divide-border">
                  {activeCampaigns.map((ac) => (
                    <li key={ac.id}>
                      <Link href={`/admin/ads/campaigns/${ac.id}`} className="flex items-center gap-3 px-5 py-3 text-sm transition-colors hover:bg-surface-muted/60">
                        <span className="min-w-0 flex-1 truncate text-ink">{ac.name}</span>
                        <span className="text-xs text-subtle">{ac.advertiser?.company_name ?? ""}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="px-5 py-8 text-center text-sm text-muted">No ad impressions recorded in the last 30 days.</p>}
            </CardContent>
          </Card>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {canWrite && (
          <Card>
            <CardHeader><div><CardTitle>Drafts & scheduled</CardTitle><CardDescription>Recently edited work in progress</CardDescription></div></CardHeader>
            <CardContent className="p-0">
              {drafts.length ? (
                <ul className="divide-y divide-border">
                  {drafts.map((d) => (
                    <li key={d.id}>
                      <Link href={`/admin/articles/${d.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-muted">
                        {d.status === "scheduled" ? <CalendarClock className="size-4 text-brand" /> : <FilePen className="size-4 text-subtle" />}
                        <span className="min-w-0 flex-1 truncate text-sm text-ink">{d.title}</span>
                        <Badge tone={d.status === "scheduled" ? "brand" : "neutral"}>{d.status}</Badge>
                        <span className="hidden text-xs text-subtle sm:inline">{formatDateTime(d.status === "scheduled" ? d.published_at : d.updated_at)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="px-5 py-8 text-center text-sm text-muted">No drafts. Time to write something great.</p>}
            </CardContent>
          </Card>
        )}
        {can(staff, "activity.view") && (
          <Card>
            <CardHeader>
              <div><CardTitle>Recent activity</CardTitle><CardDescription>Audit trail of changes made in the dashboard</CardDescription></div>
              <Link href="/admin/activity" className="text-[13px] text-muted hover:text-ink">View all</Link>
            </CardHeader>
            <CardContent className="p-0">
              {activity.length ? (
                <ul className="divide-y divide-border">
                  {activity.map((a) => (
                    <li key={a.id} className="px-5 py-3">
                      <p className="text-sm text-ink"><span className="font-medium">{a.actor?.full_name ?? "Someone"}</span> {a.summary}</p>
                      <p className="mt-0.5 text-xs text-subtle">{a.entity_type} · {formatDateTime(a.created_at)}</p>
                    </li>
                  ))}
                </ul>
              ) : <p className="px-5 py-8 text-center text-sm text-muted">No activity recorded yet.</p>}
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
