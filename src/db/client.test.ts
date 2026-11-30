import type { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";

const readDatabaseUrl = vi.hoisted(() =>
  vi.fn(() => "postgres://portfolio:portfolio@127.0.0.1:5432/portfolio"),
);

vi.mock("@/env", () => ({
  env: {
    get DATABASE_URL() {
      return readDatabaseUrl();
    },
  },
}));

describe("db client", () => {
  beforeEach(() => {
    vi.resetModules();
    readDatabaseUrl.mockClear();
    Reflect.deleteProperty(globalThis, "portfolioDb");
  });

  it("does not read the environment when imported", async () => {
    await import("@/db/client");

    expect(readDatabaseUrl).not.toHaveBeenCalled();
  });

  it("builds the connection on first use and reuses it afterwards", async () => {
    const { db } = await import("@/db/client");

    expect(typeof db.select).toBe("function");
    expect(typeof db.transaction).toBe("function");
    expect(readDatabaseUrl).toHaveBeenCalledTimes(1);
  });

  it("shares one instance across module reloads", async () => {
    await (
      await import("@/db/client")
    ).db.select;
    vi.resetModules();
    await (
      await import("@/db/client")
    ).db.select;

    expect(readDatabaseUrl).toHaveBeenCalledTimes(1);
  });

  it("gives up on a connection attempt after five seconds", async () => {
    const { db } = await import("@/db/client");
    const pool = (db as unknown as { $client: { options: { connectionTimeoutMillis?: number } } })
      .$client;

    expect(pool.options.connectionTimeoutMillis).toBe(5000);
  });

  it("reports idle pool errors without crashing the process", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { db } = await import("@/db/client");
    const pool = (db as unknown as { $client: EventEmitter }).$client;

    expect(() => pool.emit("error", new Error("terminating connection"))).not.toThrow();
    expect(consoleError).toHaveBeenCalledTimes(1);

    consoleError.mockRestore();
  });
});
