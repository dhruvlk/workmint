import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { RUN_BUDGET_MS, processDueCampaigns, publishDueArticles } from "@/lib/newsletter";
import { isEmailConfigured } from "@/lib/server-env";
import { logJob, rejectUnauthorizedCron } from "@/lib/cron/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Hourly job (called by the external scheduler; Vercel Cron also calls it once a day as a backup).
 *  1. publishes scheduled posts whose time has come and refreshes caches;
 *  2. sends due newsletter campaigns — resumable and duplicate-safe, see src/lib/newsletter.ts.
 * Requires `Authorization: Bearer <CRON_SECRET>`. Safe to call more than once, including concurrently.
 */
async function run(req: NextRequest) {
  const denied = rejectUnauthorizedCron(req);
  if (denied) return denied;
  const started = Date.now();
  // Optional ?budget=<seconds> (5–240) so callers with short HTTP timeouts — e.g. cron-job.org's 30 s —
  // get a clean, complete response. Anything not sent in time continues on the next run.
  const requested = Number(new URL(req.url).searchParams.get("budget"));
  const budgetMs = Number.isFinite(requested) && requested > 0 ? Math.min(Math.max(requested, 5), 240) * 1000 : RUN_BUDGET_MS;
  const deadline = started + budgetMs;
  const out: Record<string, unknown> = {};
  let ok = true;

  try {
    const published = await publishDueArticles();
    out.articlesPublished = published;
    if (published > 0) revalidatePath("/", "layout");
  } catch (e) {
    ok = false;
    out.publishError = e instanceof Error ? e.message : "error";
  }

  try {
    if (!isEmailConfigured()) {
      out.newsletter = "skipped: email not configured (campaigns stay queued)";
    } else {
      const results = await processDueCampaigns({ deadline });
      out.campaigns = results.map((r) => ({
        id: r.id, sent: r.sent, failed: r.failed, complete: r.complete ?? false, released: r.released ?? false,
        ...(r.error ? { error: r.error } : {}),
      }));
      if (results.some((r) => r.error && !r.sent && !r.failed)) ok = false;
    }
  } catch (e) {
    ok = false;
    out.newsletterError = e instanceof Error ? e.message : "error";
  }

  out.ms = Date.now() - started;
  logJob("newsletter", { ok, ...out });
  return NextResponse.json({ ok, ...out }, { status: ok ? 200 : 500, headers: { "Cache-Control": "no-store" } });
}

export const GET = run;
export const POST = run;
