import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { DeleteEntityButton } from "@/components/admin/row-actions";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Pages" };

export default async function PagesAdmin() {
  await requirePage("pages.manage");
  const supabase = await createClient();
  const { data } = await supabase.from("pages").select("id,slug,title,status,is_system,updated_at").order("title");
  const rows = data ?? [];
  return (
    <>
      <AdminPageTitle title="Pages" description="About, legal, advertising and other standalone pages." actions={<Link href="/admin/pages/new" className={buttonVariants()}><Plus /> New page</Link>} />
      <DataTable head={["Title", "URL", "Status", "Updated", ""]} empty={!rows.length && <TableEmpty>No pages.</TableEmpty>}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td><Link href={`/admin/pages/${r.id}`} className="font-medium text-ink hover:text-brand">{r.title}</Link>{r.is_system && <Badge className="ml-2" tone="outline">system</Badge>}</Td>
            <Td><Link href={`/${r.slug}`} target="_blank" className="font-mono text-xs text-muted hover:text-brand">/{r.slug}</Link></Td>
            <Td><Badge tone={r.status === "published" ? "success" : "neutral"}>{r.status}</Badge></Td>
            <Td className="text-xs text-muted">{formatDateTime(r.updated_at)}</Td>
            <Td className="text-right">{!r.is_system && <DeleteEntityButton entity="pages" id={r.id} name={r.title} />}</Td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
