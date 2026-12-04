import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const config = JSON.parse(readFileSync(path.join(root, "vercel.json"), "utf8")) as { crons?: { path: string; schedule: string }[] };

describe("vercel.json cron jobs (Hobby plan)", () => {
  const crons = config.crons ?? [];

  it("every schedule runs at most once per day (fixed minute and hour)", () => {
    expect(crons.length).toBeGreaterThan(0);
    expect(crons.length).toBeLessThanOrEqual(2);
    for (const { schedule } of crons) {
      const [minute, hour, ...rest] = schedule.trim().split(/\s+/);
      expect(rest).toHaveLength(3);
      expect(minute, schedule).toMatch(/^\d{1,2}$/);
      expect(hour, schedule).toMatch(/^\d{1,2}$/);
    }
  });

  it("every cron path has a route handler", () => {
    for (const { path: p } of crons) {
      expect(existsSync(path.join(root, "src/app", p, "route.ts")), p).toBe(true);
    }
  });

  it("keeps the daily maintenance job and a daily newsletter backup", () => {
    const paths = crons.map((c) => c.path);
    expect(paths).toContain("/api/cron/maintenance");
    expect(paths).toContain("/api/cron/newsletter");
  });
});
