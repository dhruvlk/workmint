import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSiteSettings } from "@/lib/data/public";
import { FIELDS, pickInitial, withOptions } from "@/lib/admin/fields";
import { AdminPageTitle } from "@/components/admin/page-title";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { DeleteEntityButton, EntityDialog } from "@/components/admin/row-actions";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Sponsored content" };

export default async function SponsoredAdmin() {
  await requirePage("sponsored.manage");
  const supabase = await createClient();
  const [{ data }, { data: articles }, { data: advertisers }, { data: campaigns }, settings] = await Promise.all([
    supabase.from("sponsored_content").select("*, article:articles(id,title,slug,status), advertiser:advertisers(company_name)").order("created_at", { ascending: false }),
    supabase.from("articles").select("id,title,status").order("updated_at", { ascending: false }).limit(500),
    supabase.from("advertisers").select("id,company_name").order("company_name"),
    supabase.from("ad_campaigns").select("id,name").order("created_at", { ascending: false }),
    getSiteSettings(),
  ]);
  const rows = (data ?? []) as (Record<string, unknown> & { id: string; sponsor_name: string; sponsor_type: string; disclosure_position: string; end_at: string | null; article: { id: string; title: string; slug: string; status: string } | null; advertiser: { company_name: string } | null })[];
  const fields = withOptions(FIELDS.sponsored_content, {
    article_id: (articles ?? []).map((a) => ({ value: a.id, label: `${a.title} (${a.status})` })),
    advertiser_id: (advertisers ?? []).map((a) => ({ value: a.id, label: a.company_name })),
    campaign_id: (campaigns ?? []).map((c) => ({ value: c.id, label: c.name })),
  });
  return (
    <>
      <AdminPageTitle
        title="Sponsored content"
        description="Mark articles as paid content. Every sponsored article automatically shows a clear disclosure, a “Sponsored” label on cards, and adds rel attributes to outbound links."
        actions={<EntityDialog entity="sponsored_content" id={null} title="Mark article as sponsored" fields={fields} initial={{ sponsor_type: "sponsored", disclosure_text: settings.sponsored.default_disclosure, disclosure_position: settings.sponsored.default_position, link_rel: "sponsored nofollow" }} wide />}
      />
      <DataTable head={["Article", "Sponsor", "Type", "Disclosure", "Ends", ""]} empty={!rows.length && <TableEmpty>No sponsored articles.</TableEmpty>}>
        {rows.map((r) => (
          <tr key={r.id}>
            <Td>{r.article ? <Link href={`/admin/articles/${r.article.id}`} className="font-medium text-ink hover:text-brand">{r.article.title}</Link> : "—"}{r.article && <Badge className="ml-2" tone={r.article.status === "published" ? "success" : "neutral"}>{r.article.status}</Badge>}</Td>
            <Td>{r.sponsor_name}{r.advertiser && <span className="block text-xs text-muted">{r.advertiser.company_name}</span>}</Td>
            <Td><Badge tone="sponsored">{r.sponsor_type.replaceAll("_", " ")}</Badge></Td>
            <Td className="text-muted">{r.disclosure_position}</Td>
            <Td className="text-xs text-muted">{formatDate(r.end_at) || "—"}</Td>
            <Td className="text-right">
              <div className="flex justify-end gap-1">
                <EntityDialog entity="sponsored_content" id={r.id} title="Edit sponsorship" fields={fields} initial={pickInitial(FIELDS.sponsored_content, r)} wide />
                <DeleteEntityButton entity="sponsored_content" id={r.id} name={`sponsorship of ${r.article?.title ?? "article"}`} />
              </div>
            </Td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
