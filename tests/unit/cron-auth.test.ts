import { afterEach, describe, expect, it, vi } from "vitest";

const saved = process.env.CRON_SECRET;
afterEach(() => {
  if (saved === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = saved;
  vi.restoreAllMocks();
});

async function load(secret: string | undefined) {
  if (secret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = secret;
  vi.resetModules();
  return import("@/lib/cron/auth");
}
const req = (auth?: string) => new Request("http://x/api/cron/newsletter", { headers: auth ? { authorization: auth } : {} });

describe("cron authentication", () => {
  const SECRET = "a-long-random-cron-secret-value";

  it("accepts only the exact Bearer secret", async () => {
    const { rejectUnauthorizedCron } = await load(SECRET);
    expect(rejectUnauthorizedCron(req(`Bearer ${SECRET}`))).toBeNull();
    for (const bad of [undefined, SECRET, `bearer ${SECRET}`, `Bearer ${SECRET}x`, "Bearer "]) {
      expect(rejectUnauthorizedCron(req(bad))?.status).toBe(401);
    }
  });

  it("fails closed (503) when CRON_SECRET is missing or too short, without revealing it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const s of [undefined, "", "short"]) {
      const { rejectUnauthorizedCron } = await load(s);
      const res = rejectUnauthorizedCron(req("Bearer short"))!;
      expect(res.status).toBe(503);
      expect(JSON.stringify(await res.json())).not.toContain("short");
    }
  });
});

describe("newsletter idempotency keys", () => {
  it("are stable for the same campaign + recipients regardless of order, and differ otherwise", async () => {
    vi.resetModules();
    const { batchIdempotencyKey } = await import("@/lib/newsletter");
    const a = batchIdempotencyKey("c1", ["s2", "s1"]);
    expect(a).toBe(batchIdempotencyKey("c1", ["s1", "s2"]));
    expect(a).not.toBe(batchIdempotencyKey("c2", ["s1", "s2"]));
    expect(a).not.toBe(batchIdempotencyKey("c1", ["s1", "s3"]));
    expect(a.length).toBeLessThanOrEqual(256);
  });
});
