import { beforeEach, describe, expect, it, vi } from "vitest";

const checkDatabase = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", () => ({ db: {} }));
vi.mock("@/db/health", () => ({ checkDatabase }));

import { GET } from "./route";

describe("GET /api/health", () => {
  beforeEach(() => checkDatabase.mockReset());

  it("returns 200 when the database is reachable", async () => {
    checkDatabase.mockResolvedValue(true);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, data: { db: "ok" } });
  });

  it("returns 503 when the database is unreachable", async () => {
    checkDatabase.mockResolvedValue(false);

    const response = await GET();

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ success: false, error: "database unreachable" });
  });
});
