import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminPageTitle } from "@/components/admin/page-title";
import { CampaignEditor } from "@/components/admin/campaign-editor";

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("newsletter.manage");
  const { id } = await params;
  const supabase = await createClient();
  const isNew = id === "new";
  const [{ data: c }, { data: ads }, active] = await Promise.all([
    isNew ? Promise.resolve({ data: null }) : supabase.from("newsletter_campaigns").select("*").eq("id", id).maybeSingle(),
    supabase.from("ad_placements").select("ad_assignments(advertisement:advertisements(id,name))").eq("key", "newsletter_sponsor").maybeSingle(),
    supabase.from("subscribers").select("id", { count: "exact", head: true }).eq("status", "active"),
  ]);
  if (!isNew && !c) notFound();
  return (
    <>
      <AdminPageTitle title={isNew ? "New campaign" : c!.subject} description={`Will be sent to ${active.count ?? 0} active subscriber(s).`} />
      <CampaignEditor
        campaign={c ? { id: c.id, subject: c.subject, preheader: c.preheader, content_html: c.content_html, sponsor_ad_id: c.sponsor_ad_id, status: c.status, scheduled_at: c.scheduled_at } : null}
        sponsorOptions={(((ads as unknown as { ad_assignments: { advertisement: { id: string; name: string } | null }[] } | null)?.ad_assignments) ?? [])
          .map((a) => a.advertisement)
          .filter((a): a is { id: string; name: string } => Boolean(a))
          .map((a) => ({ value: a.id, label: a.name }))}
      />
    </>
  );
}
