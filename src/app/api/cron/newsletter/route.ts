import { NextResponse, type NextRequest } from "next/server";
import { processDueCampaigns } from "@/lib/newsletter";
import { serverEnv } from "@/lib/server-env";

export const maxDuration = 300;

/** Vercel Cron: sends scheduled newsletter campaigns.  Requires CRON_SECRET. */
export async function GET(req: NextRequest) {
  if (!serverEnv.cronSecret || req.headers.get("authorization") !== `Bearer ${serverEnv.cronSecret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ ok: true, campaigns: await processDueCampaigns() });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "error" }, { status: 500 });
  }
}
