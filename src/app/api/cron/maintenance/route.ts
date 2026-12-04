import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { publicClient } from "@/lib/supabase/public";
import { serverEnv } from "@/lib/server-env";

/** Vercel Cron (daily): prunes dedupe ledgers, flips due scheduled posts, refreshes caches. */
export async function GET(req: NextRequest) {
  if (!serverEnv.cronSecret || req.headers.get("authorization") !== `Bearer ${serverEnv.cronSecret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { data, error } = await publicClient().rpc("server_prune_tracking", { p_secret: serverEnv.serverSecret });
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true, result: data });
}
