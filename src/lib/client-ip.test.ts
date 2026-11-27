import { describe, expect, it } from "vitest";
import { clientIp } from "./client-ip";

const withForwardedFor = (value: string) => new Headers({ "x-forwarded-for": value });

describe("clientIp", () => {
  it("takes the first x-forwarded-for entry", () => {
    expect(clientIp(withForwardedFor("1.2.3.4, 10.0.0.1"))).toBe("1.2.3.4");
  });

  it("trims whitespace around the entry", () => {
    expect(clientIp(withForwardedFor("  1.2.3.4  ,10.0.0.1"))).toBe("1.2.3.4");
  });

  it("falls back to unknown when the header is missing", () => {
    expect(clientIp(new Headers())).toBe("unknown");
  });

  it("falls back to unknown when the first entry is blank", () => {
    expect(clientIp(withForwardedFor(" , 10.0.0.1"))).toBe("unknown");
    expect(clientIp(withForwardedFor(""))).toBe("unknown");
  });
});
