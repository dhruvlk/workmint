import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { FilterBar } from "@/components/admin/filter-bar";
import { Pagination, parsePage } from "@/components/site/pagination";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Activity log" };
const PER = 50;

export default async function ActivityAdmin({ searchParams }: { searchParams: Promise<{ type?: string; page?: string }> }) {
  await requirePage("activity.view");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const supabase = await createClient();
  let q = supabase.from("activity_logs").select("id,action,entity_type,entity_id,summary,created_at,actor:profiles(full_name,email)", { count: "exact" }).order("created_at", { ascending: false });
  if (sp.type) q = q.eq("entity_type", sp.type);
  const { data, count } = await q.range((page - 1) * PER, page * PER - 1);
  const rows = (data ?? []) as unknown as { id: string; action: string; entity_type: string; summary: string; created_at: string; actor: { full_name: string | null; email: string | null } | null }[];
  const types = ["article", "media", "categories", "tags", "authors", "comment", "subscriber", "newsletter_campaign", "ad_campaigns", "advertisements", "ad_placements", "advertisers", "sponsored_content", "settings", "seo_settings", "user_role", "pages", "navigation_items"];
  return (
    <>
      <AdminPageTitle title="Activity log" description="An audit trail of every change made through the dashboard." />
      <FilterBar searchable={false} filters={[{ name: "type", label: "Type", options: types.map((t) => ({ value: t, label: t })) }]} />
      <DataTable head={["When", "Who", "Action", "What"]} empty={!rows.length && <TableEmpty>No activity yet.</TableEmpty>}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td className="whitespace-nowrap text-xs text-muted">{formatDateTime(r.created_at)}</Td>
            <Td className="text-sm">{r.actor?.full_name ?? r.actor?.email ?? "System"}</Td>
            <Td><Badge tone="outline">{r.action}</Badge></Td>
            <Td className="text-sm text-ink-soft">{r.summary} <span className="text-xs text-subtle">· {r.entity_type}</span></Td>
          </tr>
        ))}
      </DataTable>
      <Pagination page={page} totalPages={Math.ceil((count ?? 0) / PER)} hrefFor={(p) => `/admin/activity?${new URLSearchParams({ ...(sp.type ? { type: sp.type } : {}), page: String(p) })}`} />
    </>
  );
}
