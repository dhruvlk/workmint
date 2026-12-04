import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminPageTitle } from "@/components/admin/page-title";
import { InquiryCard, type Inquiry } from "@/components/admin/inbox-items";
import { cn } from "@/lib/utils";

export const metadata = { title: "Advertiser inquiries" };
const TABS = ["new", "reviewing", "approved", "converted", "rejected", "all"];

export default async function InquiriesAdmin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePage("advertisers.manage");
  const status = (await searchParams).status ?? "new";
  const supabase = await createClient();
  let q = supabase.from("advertiser_inquiries").select("*").order("created_at", { ascending: false }).limit(200);
  if (status !== "all") q = q.eq("status", status);
  const { data } = await q;
  const rows = (data ?? []) as Inquiry[];
  return (
    <>
      <AdminPageTitle title="Advertiser inquiries" description="Partnership requests submitted from the Advertise With Us page." />
      <nav className="mb-6 flex flex-wrap gap-1.5" aria-label="Filter inquiries">
        {TABS.map((t) => <Link key={t} href={`/admin/inquiries?status=${t}`} className={cn("rounded-full px-3.5 py-1.5 text-sm capitalize", status === t ? "bg-brand-strong text-brand-contrast dark:text-brand-contrast" : "bg-surface-muted text-ink-soft")}>{t}</Link>)}
      </nav>
      {rows.length ? <div className="grid gap-4 xl:grid-cols-2">{rows.map((i) => <InquiryCard key={i.id} i={i} />)}</div> : <p className="rounded-[var(--radius-card)] border border-dashed border-border px-6 py-14 text-center text-sm text-muted">No inquiries in this view.</p>}
    </>
  );
}
