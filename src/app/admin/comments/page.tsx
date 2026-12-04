import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSiteSettings } from "@/lib/data/public";
import { AdminPageTitle } from "@/components/admin/page-title";
import { CommentsModeration, type AdminComment } from "@/components/admin/inbox-items";
import { cn } from "@/lib/utils";

export const metadata = { title: "Comments" };
const TABS = ["pending", "reported", "approved", "spam", "rejected", "all"];

export default async function CommentsAdmin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePage("comments.moderate");
  const status = (await searchParams).status ?? "pending";
  const supabase = await createClient();
  let q = supabase.from("comments").select("id,author_name,author_email,content,status,report_count,is_staff_reply,created_at,parent_id,article:articles(title,slug)").order("created_at", { ascending: false }).limit(200);
  if (status === "reported") q = q.gt("report_count", 0);
  else if (status !== "all") q = q.eq("status", status);
  const [{ data }, settings] = await Promise.all([q, getSiteSettings()]);
  return (
    <>
      <AdminPageTitle
        title="Comments"
        description={`Moderation mode: ${settings.comments.moderation === "manual" ? "every comment is held for review" : "comments publish immediately (blocked words and link-heavy comments go to spam)"}.`}
        actions={<Link href="/admin/settings?tab=comments" className="text-sm text-brand">Moderation settings →</Link>}
      />
      <nav className="mb-6 flex flex-wrap gap-1.5" aria-label="Filter comments">
        {TABS.map((t) => <Link key={t} href={`/admin/comments?status=${t}`} className={cn("rounded-full px-3.5 py-1.5 text-sm capitalize", status === t ? "bg-brand-strong text-brand-contrast dark:text-brand-contrast" : "bg-surface-muted text-ink-soft")}>{t}</Link>)}
      </nav>
      <div className="max-w-5xl"><CommentsModeration comments={(data ?? []) as unknown as AdminComment[]} /></div>
    </>
  );
}
