import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/server-env";

/**
 * Authorises scheduled-job requests (Vercel Cron and the external hourly scheduler).
 * Only `Authorization: Bearer <CRON_SECRET>` is accepted — never a query-string secret,
 * which would end up in access logs. Returns a response to send back when the request
 * must be rejected, or null when it may proceed.
 */
export function rejectUnauthorizedCron(req: Request): NextResponse | null {
  const secret = serverEnv.cronSecret;
  if (!secret || secret.length < 16) {
    console.error(JSON.stringify({ job: "cron", event: "misconfigured", reason: "CRON_SECRET missing or shorter than 16 characters" }));
    return NextResponse.json({ ok: false, error: "scheduled jobs are not configured" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const given = req.headers.get("authorization") ?? "";
  // Compare fixed-length digests so neither length nor content leaks through timing.
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(`Bearer ${secret}`).digest();
  if (!timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  return null;
}

/** One structured log line per run — counts and ids only, never emails or secrets. */
export function logJob(job: string, data: Record<string, unknown>) {
  console.info(JSON.stringify({ job, at: new Date().toISOString(), ...data }));
}
