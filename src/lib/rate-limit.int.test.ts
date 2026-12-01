import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { rateLimits } from "@/db/schema";
import { hitRateLimit, rateLimitKey } from "./rate-limit";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/env", () => ({ env: { AUTH_SECRET: "test-secret" } }));

const WINDOW_SECONDS = 60;
const START = new Date("2026-01-01T00:00:10.000Z");

async function hitTimes(key: string, times: number) {
  const results = [];
  for (let i = 0; i < times; i += 1) results.push(await hitRateLimit(key, 30, WINDOW_SECONDS));
  return results;
}

describe("hitRateLimit", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("allows 30 hits in a window and rejects the 31st", () =>
    withTestDb(async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(START);

      const results = await hitTimes("k", 31);

      expect(results.slice(0, 30).every((result) => result.allowed)).toBe(true);
      expect(results[29]?.remaining).toBe(0);
      expect(results[30]).toMatchObject({ allowed: false, remaining: 0 });
    }));

  it("counts down remaining", () =>
    withTestDb(async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(START);

      const [first, second] = await hitTimes("k", 2);

      expect([first?.remaining, second?.remaining]).toEqual([29, 28]);
    }));

  it("reports seconds until the window resets", () =>
    withTestDb(async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(START);

      expect((await hitRateLimit("k", 30, WINDOW_SECONDS)).retryAfterSeconds).toBe(50);
    }));

  it("resets in the next window", () =>
    withTestDb(async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(START);
      await hitTimes("k", 31);

      vi.setSystemTime(new Date("2026-01-01T00:01:00.000Z"));

      expect(await hitRateLimit("k", 30, WINDOW_SECONDS)).toMatchObject({
        allowed: true,
        remaining: 29,
      });
    }));

  it("counts keys independently", () =>
    withTestDb(async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(START);
      await hitTimes("a", 31);

      expect((await hitRateLimit("b", 30, WINDOW_SECONDS)).allowed).toBe(true);
    }));

  it("deletes only that key's rows from earlier windows", () =>
    withTestDb(async (db) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(START);
      await hitTimes("a", 1);
      await hitTimes("b", 1);

      vi.setSystemTime(new Date("2026-01-01T00:02:30.000Z"));
      // The random global sweep would also remove b's stale row.
      await hitRateLimit("a", 30, WINDOW_SECONDS, { shouldSweep: () => false });

      expect(await db.select().from(rateLimits).where(eq(rateLimits.key, "a"))).toHaveLength(1);
      expect(await db.select().from(rateLimits).where(eq(rateLimits.key, "b"))).toHaveLength(1);
    }));

  it("sweeps other keys' stale windows when the decider says so", () =>
    withTestDb(async (db) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(START);
      await hitTimes("a", 1);
      await hitTimes("b", 1);

      vi.setSystemTime(new Date("2026-01-01T00:02:30.000Z"));
      await hitRateLimit("c", 30, WINDOW_SECONDS, { shouldSweep: () => true });

      expect((await db.select().from(rateLimits)).map((row) => row.key)).toEqual(["c"]);
    }));

  it("leaves other keys alone when the decider declines", () =>
    withTestDb(async (db) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(START);
      await hitTimes("a", 1);

      vi.setSystemTime(new Date("2026-01-01T00:02:30.000Z"));
      await hitRateLimit("c", 30, WINDOW_SECONDS, { shouldSweep: () => false });

      expect(await db.select().from(rateLimits)).toHaveLength(2);
    }));

  it("keeps other keys' current-window rows when sweeping", () =>
    withTestDb(async (db) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(START);
      await hitTimes("a", 1);

      await hitRateLimit("c", 30, WINDOW_SECONDS, { shouldSweep: () => true });

      expect(await db.select().from(rateLimits)).toHaveLength(2);
    }));

  it("sweeps on roughly one call in fifty by default", () =>
    withTestDb(async (db) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(START);
      await hitTimes("a", 1);
      vi.setSystemTime(new Date("2026-01-01T00:02:30.000Z"));
      const random = vi.spyOn(Math, "random");

      random.mockReturnValue(0.5);
      await hitRateLimit("c", 30, WINDOW_SECONDS);
      expect(await db.select().from(rateLimits)).toHaveLength(2);

      random.mockReturnValue(0.01);
      await hitRateLimit("c", 30, WINDOW_SECONDS);
      expect(await db.select().from(rateLimits)).toHaveLength(1);
    }));

  it("still answers when the global sweep fails", () =>
    withTestDb(async (db) => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.spyOn(db, "delete").mockImplementation(() => {
        throw new Error("sweep failed");
      });

      expect(
        await hitRateLimit("k", 30, WINDOW_SECONDS, { shouldSweep: () => true }),
      ).toMatchObject({ allowed: true });
      expect(logged).toHaveBeenCalled();
    }));

  it("still answers when the cleanup delete fails", () =>
    withTestDb(async (db) => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.spyOn(db, "delete").mockImplementation(() => {
        throw new Error("delete failed");
      });

      expect(await hitRateLimit("k", 30, WINDOW_SECONDS)).toMatchObject({ allowed: true });
      expect(logged).toHaveBeenCalled();
    }));
});

describe("rateLimitKey", () => {
  it("hashes the address so the raw IP is never stored", () => {
    const key = rateLimitKey("react", "203.0.113.9");

    expect(key).toMatch(/^react:[0-9a-f]{64}$/);
    expect(key).not.toContain("203.0.113.9");
  });

  it("is stable per address and differs between addresses and scopes", () => {
    expect(rateLimitKey("react", "1.1.1.1")).toBe(rateLimitKey("react", "1.1.1.1"));
    expect(rateLimitKey("react", "1.1.1.1")).not.toBe(rateLimitKey("react", "1.1.1.2"));
    expect(rateLimitKey("react", "1.1.1.1")).not.toBe(rateLimitKey("other", "1.1.1.1"));
  });
});
