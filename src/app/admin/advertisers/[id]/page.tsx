import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, Plus } from "lucide-react";
import { requirePage, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FIELDS, pickInitial } from "@/lib/admin/fields";
import { AdminPageTitle } from "@/components/admin/page-title";
import { EntityForm } from "@/components/admin/entity-form";
import { DataTable, TableEmpty, Td } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

export default async function AdvertiserDetail({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requirePage("advertisers.manage");
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: adv }, { data: campaigns }, { data: sponsored }] = await Promise.all([
    supabase.from("advertisers").select("*").eq("id", id).maybeSingle(),
    supabase.from("ad_campaigns").select("id,name,status,start_at,end_at,budget,currency").eq("advertiser_id", id).order("created_at", { ascending: false }),
    supabase.from("sponsored_content").select("id,sponsor_type,article:articles(title,slug)").eq("advertiser_id", id),
  ]);
  if (!adv) notFound();
  return (
    <>
      <AdminPageTitle
        title={adv.company_name}
        description={`Advertiser since ${formatDate(adv.created_at)}`}
        actions={
          <>
            {adv.email && <a href={`mailto:${adv.email}`} className={buttonVariants({ variant: "secondary" })}><Mail /> Contact</a>}
            {can(staff, "ads.manage") && <Link href={`/admin/ads/campaigns?new=1&advertiser=${adv.id}`} className={buttonVariants()}><Plus /> New campaign</Link>}
          </>
        }
      />
      <div className="grid gap-8 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <EntityForm entity="advertisers" id={adv.id} fields={FIELDS.advertisers} initial={pickInitial(FIELDS.advertisers, adv)} />
        </div>
        <div className="space-y-6 xl:col-span-2">
          <section>
            <h2 className="mb-3 text-sm font-semibold text-ink">Campaign history</h2>
            <DataTable head={["Campaign", "Status", "Dates"]} className="[&_table]:min-w-0" empty={!campaigns?.length && <TableEmpty>No campaigns yet.</TableEmpty>}>
              {(campaigns ?? []).map((c) => (
                <tr key={c.id}>
                  <Td><Link href={`/admin/ads/campaigns/${c.id}`} className="font-medium text-ink hover:text-brand">{c.name}</Link></Td>
                  <Td><Badge tone={c.status === "active" ? "success" : "neutral"}>{c.status}</Badge></Td>
                  <Td className="text-xs text-muted">{formatDate(c.start_at) || "—"} → {formatDate(c.end_at) || "open"}</Td>
                </tr>
              ))}
            </DataTable>
          </section>
          <section>
            <h2 className="mb-3 text-sm font-semibold text-ink">Sponsored articles</h2>
            {sponsored?.length ? (
              <ul className="space-y-2 text-sm">
                {(sponsored as unknown as { id: string; sponsor_type: string; article: { title: string; slug: string } | null }[]).map((s) => (
                  <li key={s.id}><Link href={`/articles/${s.article?.slug}`} target="_blank" className="text-ink hover:text-brand">{s.article?.title}</Link> <span className="text-xs text-muted">· {s.sponsor_type.replaceAll("_", " ")}</span></li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">None.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
