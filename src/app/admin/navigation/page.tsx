import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FIELDS, pickInitial } from "@/lib/admin/fields";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { DeleteEntityButton, EntityDialog, FieldToggle, MoveButtons } from "@/components/admin/row-actions";

export const metadata = { title: "Navigation" };
const LOCATIONS = [["header", "Header menu"], ["footer_explore", "Footer · Explore"], ["footer_company", "Footer · Company"], ["footer_legal", "Footer · Legal"]] as const;

export default async function NavigationAdmin() {
  await requirePage("navigation.manage");
  const supabase = await createClient();
  const { data } = await supabase.from("navigation_items").select("*").order("sort_order");
  const rows = (data ?? []) as (Record<string, unknown> & { id: string; label: string; href: string; location: string; is_active: boolean })[];
  return (
    <>
      <AdminPageTitle title="Navigation" description="Control the header and footer menus without touching code." actions={<EntityDialog entity="navigation_items" id={null} title="New menu item" fields={FIELDS.navigation_items} initial={{ location: "header", is_active: true, sort_order: 100 }} />} />
      <div className="space-y-8">
        {LOCATIONS.map(([loc, label]) => {
          const items = rows.filter((r) => r.location === loc);
          return (
            <section key={loc}>
              <h2 className="mb-3 text-sm font-semibold text-ink">{label}</h2>
              <DataTable head={["Order", "Label", "Link", "Visible", ""]} empty={!items.length && <TableEmpty>No items in this menu.</TableEmpty>}>
                {items.map((r) => (
                  <tr key={r.id}>
                    <Td className="w-24"><MoveButtons entity="navigation_items" id={r.id} /></Td>
                    <Td className="font-medium text-ink">{r.label}</Td>
                    <Td className="font-mono text-xs text-muted">{r.href}</Td>
                    <Td><FieldToggle entity="navigation_items" id={r.id} field="is_active" checked={r.is_active} label={`Show ${r.label}`} /></Td>
                    <Td className="text-right">
                      <div className="flex justify-end gap-1">
                        <EntityDialog entity="navigation_items" id={r.id} title={`Edit ${r.label}`} fields={FIELDS.navigation_items} initial={pickInitial(FIELDS.navigation_items, r)} />
                        <DeleteEntityButton entity="navigation_items" id={r.id} name={r.label} />
                      </div>
                    </Td>
                  </tr>
                ))}
              </DataTable>
            </section>
          );
        })}
      </div>
    </>
  );
}
