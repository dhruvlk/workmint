import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { publicClient } from "@/lib/supabase/public";
import { serverEnv } from "@/lib/server-env";
import { logJob, rejectUnauthorizedCron } from "@/lib/cron/auth";

export const dynamic = "force-dynamic";

/** Vercel Cron (daily): prunes tracking/dedupe ledgers, flips due scheduled posts, refreshes caches. */
async function run(req: NextRequest) {
  const denied = rejectUnauthorizedCron(req);
  if (denied) return denied;
  const { data, error } = await publicClient().rpc("server_prune_tracking", { p_secret: serverEnv.serverSecret });
  if (error) {
    logJob("maintenance", { ok: false, error: error.message });
    return NextResponse.json({ ok: false, error: error.message }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
  revalidatePath("/", "layout");
  logJob("maintenance", { ok: true, result: data });
  return NextResponse.json({ ok: true, result: data }, { headers: { "Cache-Control": "no-store" } });
}

export const GET = run;
export const POST = run;
