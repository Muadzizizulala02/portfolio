import { describe, expect, it } from "vitest";
import { clientIp, rateLimitSubject } from "./client-ip";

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

describe("rateLimitSubject", () => {
  it("keeps an IPv4 address whole", () => {
    expect(rateLimitSubject("203.0.113.9")).toBe("203.0.113.9");
    expect(rateLimitSubject("203.0.113.10")).not.toBe(rateLimitSubject("203.0.113.9"));
  });

  it("buckets IPv6 addresses by their /64 prefix", () => {
    const a = rateLimitSubject("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
    const b = rateLimitSubject("2001:db8:1:2:1:2:3:4");

    expect(a).toBe(b);
    expect(rateLimitSubject("2001:db8:1:3::1")).not.toBe(a);
    expect(rateLimitSubject("2001:db8:2:2::1")).not.toBe(a);
  });

  it("expands compressed and mixed-case forms before bucketing", () => {
    expect(rateLimitSubject("2001:DB8:0:0:ffff::1")).toBe(rateLimitSubject("2001:db8::1"));
    expect(rateLimitSubject("2001:db8::1")).toBe(rateLimitSubject("2001:0db8:0000:0000::9"));
    expect(rateLimitSubject("::1")).toBe(rateLimitSubject("0:0:0:0:5::7"));
  });

  it("treats an IPv4-mapped address as that IPv4 address", () => {
    expect(rateLimitSubject("::ffff:203.0.113.9")).toBe(rateLimitSubject("203.0.113.9"));
    expect(rateLimitSubject("::ffff:cb00:7109")).toBe(rateLimitSubject("203.0.113.9"));
    expect(rateLimitSubject("::ffff:203.0.113.10")).not.toBe(rateLimitSubject("203.0.113.9"));
  });

  it("ignores an IPv6 zone identifier", () => {
    expect(rateLimitSubject("fe80::1%eth0")).toBe(rateLimitSubject("fe80::2"));
  });

  it.each(["", "unknown", "garbage", "1.2.3", "1.2.3.4.5", "999.1.1.1", "2001:db8::g", "1::2::3"])(
    "maps %j to unknown",
    (value) => {
      expect(rateLimitSubject(value)).toBe("unknown");
    },
  );
});
