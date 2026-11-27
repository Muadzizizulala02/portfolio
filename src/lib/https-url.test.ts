import { describe, expect, it } from "vitest";
import { httpsUrlSchema, optionalHttpsUrlSchema } from "./https-url";

describe("httpsUrlSchema", () => {
  it("accepts and trims an https URL", () => {
    expect(httpsUrlSchema.parse("  https://example.com/a ")).toBe("https://example.com/a");
  });

  it.each([
    "http://example.com",
    "javascript:alert(1)",
    "data:text/html,x",
    "ftp://x.com",
    "example.com",
    "",
  ])("rejects %j", (value) => {
    expect(httpsUrlSchema.safeParse(value).success).toBe(false);
  });
});

describe("optionalHttpsUrlSchema", () => {
  it.each([undefined, null, "", "   "])("turns %j into null", (value) => {
    expect(optionalHttpsUrlSchema.parse(value)).toBeNull();
  });

  it("accepts an https URL and rejects anything else", () => {
    expect(optionalHttpsUrlSchema.parse("https://example.com")).toBe("https://example.com");
    expect(optionalHttpsUrlSchema.safeParse("http://example.com").success).toBe(false);
  });
});
