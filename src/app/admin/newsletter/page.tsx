import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isEmailConfigured } from "@/lib/server-env";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { StatCard } from "@/components/admin/stat-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Newsletter" };
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : "—");

export default async function NewsletterAdmin() {
  await requirePage("newsletter.manage");
  const supabase = await createClient();
  const [{ data }, active] = await Promise.all([
    supabase.from("newsletter_campaigns").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("subscribers").select("id", { count: "exact", head: true }).eq("status", "active"),
  ]);
  const rows = data ?? [];
  const sent = rows.filter((r) => r.status === "sent");
  const totals = sent.reduce((a, r) => ({ sent: a.sent + r.sent_count, opens: a.opens + r.open_count, clicks: a.clicks + r.click_count }), { sent: 0, opens: 0, clicks: 0 });
  return (
    <>
      <AdminPageTitle title="Newsletter" description="Write, schedule and send campaigns to active subscribers." actions={<Link href="/admin/newsletter/new" className={buttonVariants()}><Plus /> New campaign</Link>} />
      {!isEmailConfigured() && <p className="mb-6 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">Email delivery isn’t configured. Add RESEND_API_KEY and EMAIL_FROM (a verified Resend domain) to send campaigns.</p>}
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <StatCard label="Active subscribers" value={active.count ?? 0} href="/admin/subscribers" />
        <StatCard label="Emails delivered" value={totals.sent} hint={`${sent.length} campaigns sent`} />
        <StatCard label="Opens (approx.)" value={pct(totals.opens, totals.sent)} hint="Pixel-based; many clients block images" />
        <StatCard label="Clicks" value={pct(totals.clicks, totals.sent)} hint={`${totals.clicks} tracked clicks`} />
      </div>
      <DataTable head={["Subject", "Status", "Recipients", "Opens", "Clicks", "Date"]} empty={!rows.length && <TableEmpty>No campaigns yet.</TableEmpty>}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td><Link href={`/admin/newsletter/${r.id}`} className="font-medium text-ink hover:text-brand">{r.subject}</Link>{r.last_error && <p className="text-xs text-danger">{r.last_error}</p>}</Td>
            <Td><Badge tone={r.status === "sent" ? "success" : r.status === "scheduled" ? "brand" : r.status === "failed" ? "danger" : "neutral"}>{r.status}</Badge></Td>
            <Td className="tabular-nums">{r.status === "sent" ? `${r.sent_count}/${r.recipients_count}` : "—"}</Td>
            <Td className="tabular-nums">{r.status === "sent" ? `${r.open_count} · ${pct(r.open_count, r.sent_count)}` : "—"}</Td>
            <Td className="tabular-nums">{r.status === "sent" ? `${r.click_count} · ${pct(r.click_count, r.sent_count)}` : "—"}</Td>
            <Td className="text-xs text-muted">{formatDateTime(r.sent_at ?? r.scheduled_at ?? r.updated_at)}</Td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
