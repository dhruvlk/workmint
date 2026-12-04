import { CheckCircle2, CircleAlert, CircleMinus } from "lucide-react";
import { requirePage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { publicClient } from "@/lib/supabase/public";
import { serverEnv, isEmailConfigured } from "@/lib/server-env";
import { publicEnv } from "@/lib/env";
import { AdminPageTitle } from "@/components/admin/page-title";
import { RemoveSampleButton } from "@/components/admin/user-admin";

export const metadata = { title: "System status" };

type Check = { label: string; state: "ok" | "warn" | "optional"; detail: string };

export default async function SystemPage() {
  const staff = await requirePage("settings.manage");
  const supabase = await createClient();
  const [{ data: secretOk }, sample, bucket] = await Promise.all([
    serverEnv.serverSecret ? publicClient().rpc("verify_server_secret", { p_secret: serverEnv.serverSecret }) : Promise.resolve({ data: false }),
    Promise.all([
      supabase.from("articles").select("id", { count: "exact", head: true }).eq("is_sample", true),
      supabase.from("categories").select("id", { count: "exact", head: true }).eq("is_sample", true),
      supabase.from("authors").select("id", { count: "exact", head: true }).eq("is_sample", true),
      supabase.from("tags").select("id", { count: "exact", head: true }).eq("is_sample", true),
    ]),
    supabase.storage.from("media").list("", { limit: 1 }),
  ]);
  const sampleCount = sample.reduce((a, r) => a + (r.count ?? 0), 0);

  const checks: Check[] = [
    { label: "Supabase connection", state: "ok", detail: publicEnv.supabaseUrl },
    { label: "Server secret (WORKMINT_SERVER_SECRET)", state: secretOk ? "ok" : "warn", detail: secretOk ? "Matches the database — forms, comments and tracking are active." : serverEnv.serverSecret ? "Set, but does NOT match internal.config.server_secret." : "Not set. Public forms, comments and analytics are disabled." },
    { label: "Media storage bucket", state: bucket.error ? "warn" : "ok", detail: bucket.error ? bucket.error.message : "Bucket “media” reachable." },
    { label: "Email delivery (Resend)", state: isEmailConfigured() ? "ok" : "warn", detail: isEmailConfigured() ? `Sending as ${serverEnv.emailFrom}` : "Set RESEND_API_KEY and EMAIL_FROM to send newsletters and confirmations." },
    { label: "Cron secret (CRON_SECRET)", state: serverEnv.cronSecret ? "ok" : "warn", detail: serverEnv.cronSecret ? "Scheduled newsletters and maintenance can run." : "Set CRON_SECRET so Vercel Cron can call /api/cron/*." },
    { label: "Site URL (NEXT_PUBLIC_SITE_URL)", state: publicEnv.siteUrl.startsWith("http://localhost") ? "warn" : "ok", detail: publicEnv.siteUrl },
    { label: "Analytics hash salt", state: process.env.ANALYTICS_HASH_SALT ? "ok" : "optional", detail: process.env.ANALYTICS_HASH_SALT ? "Custom salt set." : "Falls back to the server secret. Optional." },
    { label: "Supabase secret key (invites)", state: serverEnv.supabaseSecretKey ? "ok" : "optional", detail: serverEnv.supabaseSecretKey ? "Dashboard invitations enabled." : "Optional — only needed to invite users from the dashboard." },
    { label: "Admin notification email", state: serverEnv.adminNotificationEmail ? "ok" : "optional", detail: serverEnv.adminNotificationEmail || "Optional — receive emails for new comments, messages and inquiries." },
  ];
  const Icon = { ok: CheckCircle2, warn: CircleAlert, optional: CircleMinus };
  const color = { ok: "text-brand", warn: "text-warning", optional: "text-subtle" };

  return (
    <>
      <AdminPageTitle title="System status" description="Configuration checks for production. Nothing secret is displayed here." />
      <ul className="max-w-3xl divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
        {checks.map((c) => {
          const I = Icon[c.state];
          return (
            <li key={c.label} className="flex gap-3 p-4">
              <I className={`mt-0.5 size-5 shrink-0 ${color[c.state]}`} />
              <div className="min-w-0"><p className="text-sm font-medium text-ink">{c.label}</p><p className="break-words text-sm text-muted">{c.detail}</p></div>
            </li>
          );
        })}
      </ul>
      <section className="mt-10 max-w-3xl rounded-[var(--radius-card)] border border-border bg-surface p-6">
        <h2 className="text-[15px] font-semibold text-ink">Sample content</h2>
        <p className="mt-1 text-sm text-muted">{sampleCount ? `${sampleCount} sample items (articles, categories, authors, tags) are installed to make the site look complete. They are labelled “sample” in the dashboard.` : "No sample content installed."}</p>
        {sampleCount > 0 && staff.roles.includes("super_admin") && <div className="mt-4"><RemoveSampleButton count={sampleCount} /></div>}
        {sampleCount > 0 && !staff.roles.includes("super_admin") && <p className="mt-3 text-xs text-muted">Only a Super Admin can remove it.</p>}
      </section>
    </>
  );
}
