import { describe, expect, it } from "vitest";
import { pgErrorCode } from "@/db/errors";

describe("pgErrorCode", () => {
  it("reads the code from a driver error", () => {
    expect(pgErrorCode({ code: "23505" })).toBe("23505");
  });

  it("reads the code from the cause when the driver error is wrapped", () => {
    expect(pgErrorCode(new Error("query failed", { cause: { code: "23503" } }))).toBe("23503");
  });

  it("prefers the outer code over the cause", () => {
    expect(pgErrorCode({ code: "23514", cause: { code: "23505" } })).toBe("23514");
  });

  it("returns undefined for non-objects and errors without a code", () => {
    expect(pgErrorCode("boom")).toBeUndefined();
    expect(pgErrorCode(null)).toBeUndefined();
    expect(pgErrorCode(undefined)).toBeUndefined();
    expect(pgErrorCode(new Error("plain"))).toBeUndefined();
    expect(pgErrorCode({ cause: "not an object" })).toBeUndefined();
  });
});
