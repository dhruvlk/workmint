import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminPageTitle } from "@/components/admin/page-title";
import { MessageCard, type Message } from "@/components/admin/inbox-items";
import { cn } from "@/lib/utils";

export const metadata = { title: "Messages" };
const TABS = ["inbox", "new", "replied", "archived", "pitch"];

export default async function MessagesAdmin({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  await requirePage("contact.manage");
  const view = (await searchParams).view ?? "inbox";
  const supabase = await createClient();
  let q = supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(200);
  if (view === "inbox") q = q.neq("status", "archived");
  else if (view === "pitch") q = q.eq("kind", "pitch");
  else q = q.eq("status", view);
  const { data } = await q;
  const rows = (data ?? []) as Message[];
  return (
    <>
      <AdminPageTitle title="Messages" description="Contact form messages and writer pitches." />
      <nav className="mb-6 flex flex-wrap gap-1.5" aria-label="Filter messages">
        {TABS.map((t) => <Link key={t} href={`/admin/messages?view=${t}`} className={cn("rounded-full px-3.5 py-1.5 text-sm capitalize", view === t ? "bg-brand-strong text-brand-contrast dark:text-brand-contrast" : "bg-surface-muted text-ink-soft")}>{t === "pitch" ? "Pitches" : t}</Link>)}
      </nav>
      {rows.length ? <div className="max-w-4xl space-y-3">{rows.map((m) => <MessageCard key={m.id} m={m} />)}</div> : <p className="rounded-[var(--radius-card)] border border-dashed border-border px-6 py-14 text-center text-sm text-muted">Nothing here.</p>}
    </>
  );
}
