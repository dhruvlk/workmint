import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FIELDS, pickInitial, withOptions } from "@/lib/admin/fields";
import { AdminPageTitle } from "@/components/admin/page-title";
import { EntityDialog, FieldToggle } from "@/components/admin/row-actions";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const metadata = { title: "Ad placements" };

const SCOPES = [
  { key: "any", title: "Site-wide", note: "Appears above the header on every public page." },
  { key: "home", title: "Homepage", note: "Hero → featured → latest (with sidebar) → trending → newsletter." },
  { key: "category", title: "Category pages", note: "Header → top slot → lead story → grid with in-feed slot." },
  { key: "article", title: "Article pages", note: "Top → headline → body (after intro / middle / conclusion) → footer, plus sticky sidebar." },
  { key: "newsletter", title: "Newsletter", note: "Sign-up modules and outgoing campaign emails." },
] as const;

type Placement = Record<string, unknown> & {
  id: string; key: string; name: string; description: string | null; page_scope: string; is_active: boolean;
  desktop_size: string | null; mobile_size: string | null; ad_assignments: { count: number }[];
};

export default async function PlacementsAdmin() {
  await requirePage("ads.manage");
  const supabase = await createClient();
  const [{ data }, { data: cats }] = await Promise.all([
    supabase.from("ad_placements").select("*, ad_assignments(count)").order("sort_order"),
    supabase.from("categories").select("id,name").order("name"),
  ]);
  const rows = (data ?? []) as Placement[];
  const fields = withOptions(FIELDS.ad_placements, { target_categories: (cats ?? []).map((c) => ({ value: c.id, label: c.name })) });
  const activeCount = rows.filter((r) => r.is_active).length;

  return (
    <>
      <AdminPageTitle
        title="Ad placements"
        description={`Your advertising inventory. ${activeCount} of ${rows.length} placements are live. Placements only render when active AND at least one eligible creative is assigned.`}
        actions={<EntityDialog entity="ad_placements" id={null} title="New placement" fields={fields} initial={{ page_scope: "any", rotation: "weighted", max_ads: 1, priority: 0, allowed_types: ["image", "html", "native"], target_categories: [], target_paths: [] }} wide />}
      />
      <div className="grid gap-6 xl:grid-cols-2">
        {SCOPES.map((scope) => {
          const slots = rows.filter((r) => r.page_scope === scope.key);
          if (!slots.length) return null;
          return (
            <section key={scope.key} className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-ink">{scope.title}</h2>
                  <p className="mt-0.5 text-xs text-muted">{scope.note}</p>
                </div>
                <Badge tone="outline">{slots.filter((s) => s.is_active).length}/{slots.length} live</Badge>
              </div>
              {/* Page wireframe */}
              <div className="mt-5 rounded-lg border border-border bg-bg p-3">
                <div className="mb-2 flex items-center gap-1.5" aria-hidden>
                  <span className="size-2 rounded-full bg-border-strong" /><span className="size-2 rounded-full bg-border-strong" /><span className="size-2 rounded-full bg-border-strong" />
                  <span className="ml-2 h-2 flex-1 rounded-full bg-surface-muted" />
                </div>
                <ol className="space-y-2">
                  {slots.map((s) => {
                    const ads = s.ad_assignments?.[0]?.count ?? 0;
                    return (
                      <li key={s.id} className={cn("rounded-lg border-2 border-dashed p-3 transition", s.is_active ? (ads ? "border-[var(--chart-1)] bg-brand-soft/60" : "border-[color-mix(in_oklab,var(--warning)_60%,transparent)] bg-warning-soft/50") : "border-border bg-surface-muted/50")}>
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-ink">{s.name}</p>
                            <p className="font-mono text-[11px] text-muted">{s.key} · {s.desktop_size ?? "—"} / {s.mobile_size ?? "—"} · {ads} creative{ads === 1 ? "" : "s"}</p>
                            {s.is_active && !ads && <p className="mt-1 text-[11px] font-medium text-warning">Active but no creatives assigned — nothing will show.</p>}
                          </div>
                          <FieldToggle entity="ad_placements" id={s.id} field="is_active" checked={s.is_active} label={`Activate ${s.name}`} />
                          <EntityDialog entity="ad_placements" id={s.id} title={`Configure ${s.name}`} fields={fields} initial={pickInitial(FIELDS.ad_placements, s)} wide />
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
