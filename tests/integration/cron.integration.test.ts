/**
 * End-to-end tests for the scheduled jobs: real route handlers → real SQL functions
 * (local PostgreSQL through tests/e2e/mock-supabase.mjs) → MOCKED Resend.
 * No email ever leaves the machine. Run with: bash scripts/test-cron.sh
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
const { revalidatePath } = await import("next/cache");

/** Tiny psql-based helper (no extra npm packages). Values are passed as SQL literals via lit(). */
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const lit = (v: unknown): string => (Array.isArray(v) ? `array[${v.map(lit).join(",")}]::uuid[]` : `'${String(v).replace(/'/g, "''")}'`);
const db = {
  async query(sql: string, params: unknown[] = []): Promise<{ rows: Row[] }> {
    const text = sql.replace(/\$(\d+)/g, (_m, i: string) => lit(params[Number(i) - 1]));
    const isRead = /^\s*select/i.test(text);
    const wrapped = isRead ? `select coalesce(json_agg(t), '[]'::json) from (${text}) t` : text;
    const out = execFileSync("psql", ["-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-d", process.env.TEST_DB ?? "workmint_test", "-c", wrapped], { encoding: "utf8" });
    return { rows: isRead ? (JSON.parse(out.trim() || "[]") as Row[]) : [] };
  },
};
const CRON = process.env.CRON_SECRET!;

// ---------------------------------------------------------------- Resend mock
type Sent = { key: string; to: string[] };
let delivered: Sent[] = [];
let failNext: (keyIndex: number) => "ok" | "fail" | "deliver-then-throw" = () => "ok";
let requestNo = 0;
const idem = new Map<string, string>(); // key → payload hash (Resend keeps keys for 24h)
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.startsWith("https://api.resend.com/")) return realFetch(input, init);
  const headers = new Headers(init?.headers);
  const key = headers.get("Idempotency-Key") ?? "";
  const body = String(init?.body ?? "");
  const hash = createHash("sha256").update(body).digest("hex");
  const mode = failNext(requestNo++);
  if (key && idem.has(key)) {
    if (idem.get(key) !== hash) return new Response(JSON.stringify({ name: "invalid_idempotent_request" }), { status: 409 });
    return new Response(JSON.stringify({ data: [] }), { status: 200 }); // replay: NOT delivered again
  }
  if (mode === "fail") return new Response(JSON.stringify({ name: "application_error", message: "boom" }), { status: 500 });
  const to = (JSON.parse(body) as { to: string[] }[]).flatMap((m) => m.to);
  delivered.push({ key, to });
  if (key) idem.set(key, hash);
  if (mode === "deliver-then-throw") throw new Error("socket hang up"); // delivered, but the response was lost
  return new Response(JSON.stringify({ data: to.map(() => ({ id: "x" })) }), { status: 200 });
}) as typeof fetch;

const allRecipients = () => delivered.flatMap((d) => d.to);
const dupes = () => {
  const seen = new Set<string>(); const d: string[] = [];
  for (const e of allRecipients()) { if (seen.has(e)) d.push(e); seen.add(e); }
  return d;
};

// ---------------------------------------------------------------- helpers
const newsletter = await import("@/app/api/cron/newsletter/route");
const maintenance = await import("@/app/api/cron/maintenance/route");
const lib = await import("@/lib/newsletter");

function req(path: string, auth?: string) {
  return new Request(`http://localhost${path}`, { headers: auth ? { authorization: auth } : {} }) as unknown as import("next/server").NextRequest;
}
const call = (auth = `Bearer ${CRON}`) => newsletter.GET(req("/api/cron/newsletter", auth));
const SUBS = 250;
let campaignSeq = 0;

async function newCampaign(scheduled = "now() - interval '1 minute'") {
  const id = `c1000000-0000-4000-8000-${String(++campaignSeq).padStart(12, "0")}`;
  await db.query(`insert into public.newsletter_campaigns (id, subject, content_html, status, scheduled_at) values ($1, 'Test ' || $1, '<p>Hello <a href="https://example.com">x</a></p>', 'scheduled', ${scheduled})`, [id]);
  return id;
}
const campaign = async (id: string) => (await db.query("select * from public.newsletter_campaigns where id=$1", [id])).rows[0];

beforeAll(async () => {
  await db.query("delete from public.subscribers where email like 'itest-%'");
  await db.query("update public.subscribers set status='unsubscribed' where email not like 'itest-%'");
  await db.query(`insert into public.subscribers (email, status) select 'itest-' || g || '@example.test', 'active' from generate_series(1, ${SUBS}) g`);
  await db.query("update public.newsletter_campaigns set status='draft' where status in ('scheduled','sending')");
});
beforeEach(async () => {
  delivered = []; requestNo = 0; failNext = () => "ok";
  vi.mocked(revalidatePath).mockClear();
});

// ======================================================================= tests
describe("cron authentication", () => {
  it("rejects missing and wrong secrets, and never accepts a query-string secret", async () => {
    expect((await newsletter.GET(req("/api/cron/newsletter"))).status).toBe(401);
    expect((await call("Bearer wrong-secret-value-123")).status).toBe(401);
    expect((await call(CRON)).status).toBe(401); // missing "Bearer "
    expect((await newsletter.GET(req(`/api/cron/newsletter?secret=${CRON}`))).status).toBe(401);
    expect((await maintenance.GET(req("/api/cron/maintenance", "Bearer nope"))).status).toBe(401);
    expect(delivered).toHaveLength(0);
  });

  it("fails safely (503, nothing runs) when CRON_SECRET is not configured", async () => {
    vi.resetModules();
    const saved = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "";
    const fresh = await import("@/app/api/cron/newsletter/route");
    const res = await fresh.GET(req("/api/cron/newsletter", "Bearer "));
    process.env.CRON_SECRET = saved;
    vi.resetModules();
    expect(res.status).toBe(503);
    expect(JSON.stringify(await res.json())).not.toContain(String(saved));
  });

  it("accepts the right secret and never echoes it back", async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(JSON.stringify(await res.json())).not.toContain(CRON);
  });
});

describe("newsletter delivery", () => {
  it("sends a due campaign to every active subscriber exactly once, in idempotent batches of ≤100", async () => {
    const id = await newCampaign();
    const body = await (await call()).json();
    expect(body.ok).toBe(true);
    expect(delivered.map((d) => d.to.length)).toEqual([100, 100, 50]);
    expect(delivered.every((d) => d.key.startsWith(`workmint-campaign/${id}/`))).toBe(true);
    expect(new Set(delivered.map((d) => d.key)).size).toBe(3);
    expect(allRecipients()).toHaveLength(SUBS);
    expect(dupes()).toEqual([]);
    const c = await campaign(id);
    expect(c.status).toBe("sent");
    expect(c.sent_count).toBe(SUBS);
    expect(c.recipients_count).toBe(SUBS);
    expect(JSON.stringify(body)).not.toContain("@example.test"); // no addresses in responses/logs
  });

  it("does nothing on a repeated run (duplicate execution)", async () => {
    await call();
    expect(delivered).toHaveLength(0);
  });

  it("two simultaneous runs never send the same campaign twice", async () => {
    const id = await newCampaign();
    await Promise.all([call(), call(), call()]);
    expect(allRecipients()).toHaveLength(SUBS);
    expect(dupes()).toEqual([]);
    expect((await campaign(id)).status).toBe("sent");
  });

  it("retries only the failed batch later, without re-sending anyone", async () => {
    const id = await newCampaign();
    failNext = (n) => (n === 1 ? "fail" : "ok"); // second request fails with a 500
    await call();
    let c = await campaign(id);
    expect(c.status).toBe("scheduled"); // back in the queue, delayed
    expect(c.sent_count).toBe(150);
    expect(allRecipients()).toHaveLength(150);
    // an immediate run must NOT retry yet (back-off) …
    await call();
    expect(allRecipients()).toHaveLength(150);
    // … but after the back-off it sends only the 100 who failed
    await db.query("update internal.newsletter_deliveries set updated_at = now() - interval '6 minutes' where campaign_id=$1", [id]);
    await db.query("update public.newsletter_campaigns set scheduled_at = now() - interval '1 minute' where id=$1", [id]);
    await call();
    expect(allRecipients()).toHaveLength(SUBS);
    expect(dupes()).toEqual([]);
    c = await campaign(id);
    expect(c.status).toBe("sent");
    expect(c.sent_count).toBe(SUBS);
    expect(c.failed_count).toBe(0);
  });

  it("a lost provider response is retried with the same idempotency key, so nobody gets two emails", async () => {
    const id = await newCampaign();
    failNext = (n) => (n === 0 ? "deliver-then-throw" : "ok");
    await call();
    expect(allRecipients()).toHaveLength(SUBS); // Resend did deliver all 250
    await db.query("update internal.newsletter_deliveries set updated_at = now() - interval '6 minutes' where campaign_id=$1", [id]);
    await db.query("update public.newsletter_campaigns set scheduled_at = now() - interval '1 minute' where id=$1", [id]);
    await call(); // retries the 100 "failed" → same key + same payload → replayed, not re-sent
    expect(allRecipients()).toHaveLength(SUBS);
    expect(dupes()).toEqual([]);
    expect((await campaign(id)).status).toBe("sent");
  });

  it("resumes a run that crashed mid-campaign (expired lease) and only emails the rest", async () => {
    const id = await newCampaign();
    const s = process.env.WORKMINT_SERVER_SECRET!;
    // A previous run claimed it, sent to the first 100, then died before finishing.
    await db.query("select * from public.server_due_campaigns($1)", [s]);
    await db.query("select public.server_prepare_campaign($1, $2)", [s, id]);
    const first = (await db.query("select subscriber_id from public.server_campaign_batch($1,$2,100)", [s, id])).rows.map((r) => r.subscriber_id);
    await db.query("select public.server_mark_deliveries($1,$2,$3,true,null)", [s, id, first]);
    await call(); // lease still live → left alone
    expect(delivered).toHaveLength(0);
    await db.query("update public.newsletter_campaigns set claimed_at = now() - interval '20 minutes' where id=$1", [id]);
    await call();
    expect(allRecipients()).toHaveLength(SUBS - 100);
    const c = await campaign(id);
    expect(c.status).toBe("sent");
    expect(c.sent_count).toBe(SUBS);
    expect(c.reclaim_count).toBe(1);
  });

  it("stops at the time budget and hands the rest to the next run", async () => {
    const id = await newCampaign();
    const results = await lib.processDueCampaigns({ deadline: Date.now() - 1 });
    expect(results.find((r) => r.id === id)?.released).toBe(true);
    expect(delivered).toHaveLength(0);
    expect((await campaign(id)).status).toBe("scheduled");
    await call();
    expect(allRecipients()).toHaveLength(SUBS);
  });

  it("honours a short ?budget= from external schedulers and continues next run", async () => {
    const id = await newCampaign();
    const res = await newsletter.GET(req("/api/cron/newsletter?budget=5", `Bearer ${CRON}`));
    expect(res.status).toBe(200);
    expect(JSON.stringify(await res.json()).length).toBeLessThan(1024); // stays within cron-job.org's output limit
    // 5 s budget is enough for this small list; either way nobody is emailed twice
    await call();
    expect(allRecipients()).toHaveLength(SUBS);
    expect(dupes()).toEqual([]);
    expect((await campaign(id)).status).toBe("sent");
  });

  it("leaves future campaigns alone", async () => {
    const id = await newCampaign("now() + interval '2 hours'");
    await call();
    expect(delivered).toHaveLength(0);
    expect((await campaign(id)).status).toBe("scheduled");
    await db.query("update public.newsletter_campaigns set status='draft' where id=$1", [id]);
  });
});

describe("scheduled publishing and maintenance", () => {
  it("publishes due posts once and refreshes caches", async () => {
    const cat = (await db.query("select id from public.categories limit 1")).rows[0].id;
    await db.query("delete from public.articles where slug='itest-scheduled'");
    await db.query("insert into public.articles (title, slug, status, published_at, category_id, content_html) values ('Integration scheduled', 'itest-scheduled', 'scheduled', now() - interval '1 minute', $1, '<p>x</p>')", [cat]);
    const body = await (await call()).json();
    expect(body.articlesPublished).toBe(1);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect((await db.query("select status from public.articles where slug='itest-scheduled'")).rows[0].status).toBe("published");
    vi.mocked(revalidatePath).mockClear();
    const again = await (await call()).json();
    expect(again.articlesPublished).toBe(0);
    expect(revalidatePath).not.toHaveBeenCalled();
    await db.query("delete from public.articles where slug='itest-scheduled'");
  });

  it("maintenance prunes, publishes and revalidates", async () => {
    const res = await maintenance.GET(req("/api/cron/maintenance", `Bearer ${CRON}`));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.result).toHaveProperty("rate_limits");
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});
