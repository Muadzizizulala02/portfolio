import { describe, expect, it } from "vitest";
import { z } from "zod";
import { fail, failFromZod, ok } from "./action-result";

describe("action results", () => {
  it("wraps data in a success result", () => {
    expect(ok({ id: 1 })).toEqual({ success: true, data: { id: 1 } });
  });

  it("builds a failure with and without field errors", () => {
    expect(fail("Nope")).toEqual({ success: false, error: "Nope" });
    expect(fail("Nope", { title: ["Required"] })).toEqual({
      success: false,
      error: "Nope",
      fieldErrors: { title: ["Required"] },
    });
  });

  it("maps zod issues to the first message and per-field errors", () => {
    const parsed = z
      .object({ name: z.string().min(2, "Too short"), age: z.number() })
      .safeParse({ name: "a", age: "x" });
    if (parsed.success) throw new Error("expected failure");
    const result = failFromZod(parsed.error);
    expect(result).toMatchObject({
      success: false,
      error: "Too short",
      fieldErrors: { name: ["Too short"], age: [expect.any(String)] },
    });
  });

  it("omits field errors for issues without a path", () => {
    const parsed = z.string().safeParse(1);
    if (parsed.success) throw new Error("expected failure");
    expect(failFromZod(parsed.error)).toEqual({ success: false, error: expect.any(String) });
  });
});
