import { describe, expect, it } from "vitest";
import { apiData, apiError } from "./api-response";

describe("api responses", () => {
  it("wraps data and disables caching", async () => {
    const response = apiData({ a: 1 });

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ success: true, data: { a: 1 } });
  });

  it("wraps an error with its status and extra headers", async () => {
    const response = apiError("Nope", 429, { "Retry-After": "5" });

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("5");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ success: false, error: "Nope" });
  });
});
