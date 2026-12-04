import { Download } from "lucide-react";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { SubscriberActions } from "@/components/admin/inbox-items";
import { StatCard } from "@/components/admin/stat-card";
import { Pagination, parsePage } from "@/components/site/pagination";
import { buttonVariants } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Subscribers" };
const PER = 50;

export default async function SubscribersAdmin({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requirePage("subscribers.manage");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const supabase = await createClient();
  let q = supabase.from("subscribers").select("id,email,name,status,source,consented_at,confirmed_at,created_at", { count: "exact" }).order("created_at", { ascending: false });
  if (sp.q) q = q.ilike("email", `%${sp.q.replace(/[%_]/g, "")}%`);
  if (sp.status) q = q.eq("status", sp.status);
  const [{ data, count }, active, pending, unsub] = await Promise.all([
    q.range((page - 1) * PER, page * PER - 1),
    supabase.from("subscribers").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("subscribers").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("subscribers").select("id", { count: "exact", head: true }).eq("status", "unsubscribed"),
  ]);
  const rows = data ?? [];
  const qs = new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.status ? { status: sp.status } : {}) }).toString();
  return (
    <>
      <AdminPageTitle
        title="Subscribers"
        description="Newsletter audience with consent records. Unsubscribes are honoured immediately."
        actions={<a href={`/admin/subscribers/export${qs ? `?${qs}` : ""}`} className={buttonVariants({ variant: "secondary" })}><Download /> Export CSV</a>}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Active" value={active.count ?? 0} />
        <StatCard label="Awaiting confirmation" value={pending.count ?? 0} />
        <StatCard label="Unsubscribed" value={unsub.count ?? 0} />
      </div>
      <FilterBar placeholder="Search by email" filters={[{ name: "status", label: "Status", options: ["active", "pending", "unsubscribed", "bounced"].map((s) => ({ value: s, label: s })) }]} />
      <DataTable head={["Email", "Source", "Consent", "Joined", "Status"]} empty={!rows.length && <TableEmpty>No subscribers match.</TableEmpty>}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td><p className="font-medium text-ink">{r.email}</p>{r.name && <p className="text-xs text-muted">{r.name}</p>}</Td>
            <Td className="text-muted">{r.source}</Td>
            <Td className="text-xs text-muted">{r.consented_at ? formatDateTime(r.consented_at) : "—"}{r.confirmed_at && <span className="block">confirmed {formatDateTime(r.confirmed_at)}</span>}</Td>
            <Td className="text-xs text-muted">{formatDateTime(r.created_at)}</Td>
            <Td><SubscriberActions id={r.id} status={r.status} email={r.email} /></Td>
          </tr>
        ))}
      </DataTable>
      <Pagination page={page} totalPages={Math.ceil((count ?? 0) / PER)} hrefFor={(p) => `/admin/subscribers?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.status ? { status: sp.status } : {}), page: String(p) })}`} />
    </>
  );
}
