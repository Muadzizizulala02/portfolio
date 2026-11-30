import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { rateLimits, reactions } from "@/db/schema";
import { createPost } from "@/features/posts/repository";
import { input, publish } from "@tests/posts-fixtures";
import { GET, POST } from "./route";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/env", () => ({
  env: { AUTH_SECRET: "test-secret", SITE_URL: "https://portfolio.test/some/path" },
}));

const ORIGIN = "https://portfolio.test";
const VID = "0b8c9a42-7e0d-4f6e-8d57-1b7a2d9c4e22";
const UUID_V4 = "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";

type PostOptions = {
  slug?: string;
  origin?: string | null;
  vid?: string | null;
  body?: unknown;
  ip?: string;
};

const contextFor = (slug: string) => ({ params: Promise.resolve({ slug }) });

function postRequest(options: PostOptions = {}): NextRequest {
  const { slug = "hello", origin = ORIGIN, vid = VID, ip = "198.51.100.7" } = options;
  const body = "body" in options ? options.body : { emoji: "heart", active: true };
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-forwarded-for": ip,
  };
  if (origin !== null) headers.origin = origin;
  if (vid !== null) headers.cookie = `vid=${vid}`;
  return new NextRequest(`${ORIGIN}/api/posts/${slug}/reactions`, {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const send = (options: PostOptions = {}) =>
  POST(postRequest(options), contextFor(options.slug ?? "hello"));

function getRequest(slug: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`${ORIGIN}/api/posts/${slug}/reactions`, { headers });
}

const fetchSummary = (slug: string, headers?: Record<string, string>) =>
  GET(getRequest(slug, headers), contextFor(slug));

const bodyOf = (response: Response) => response.json() as Promise<Record<string, unknown>>;

const failWith = (error: string) => ({ success: false, error });

describe("POST /api/posts/:slug/reactions", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("records a reaction and returns the fresh summary without issuing a cookie", () =>
    withTestDb(async () => {
      await publish("hello");

      const response = await send();

      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("set-cookie")).toBeNull();
      expect(await bodyOf(response)).toEqual({
        success: true,
        data: {
          counts: { thumbsup: 0, heart: 1, fire: 0, tada: 0, thinking: 0 },
          mine: ["heart"],
        },
      });
    }));

  it("withdraws a reaction", () =>
    withTestDb(async (db) => {
      await publish("hello");
      await send();

      const response = await send({ body: { emoji: "heart", active: false } });

      expect(response.status).toBe(200);
      expect(await db.select().from(reactions)).toHaveLength(0);
    }));

  it("POST without a vid cookie returns 400 and writes no row", () =>
    withTestDb(async (db) => {
      await publish("hello");

      const response = await send({ vid: null });

      expect(response.status).toBe(400);
      expect(await bodyOf(response)).toEqual(failWith("Visitor cookie missing or invalid"));
      expect(await db.select().from(reactions)).toHaveLength(0);
    }));

  it.each(["not-a-uuid", "00000000-0000-0000-0000-000000000000", ""])(
    "rejects the malformed vid %j with 400 and no row",
    (vid) =>
      withTestDb(async (db) => {
        await publish("hello");

        expect((await send({ vid })).status).toBe(400);
        expect(await db.select().from(reactions)).toHaveLength(0);
      }),
  );

  it.each([
    ["a foreign origin", "https://evil.example"],
    ["a different scheme", "http://portfolio.test"],
    ["a different port", "https://portfolio.test:8443"],
    ["a suffix-spoofed host", "https://portfolio.test.evil.example"],
    ["the opaque null origin", "null"],
    ["an origin with a trailing slash", "https://portfolio.test/"],
  ])("POST with %s returns 403 and writes no row", (_label, origin) =>
    withTestDb(async (db) => {
      await publish("hello");

      const response = await send({ origin });

      expect(response.status).toBe(403);
      expect(await bodyOf(response)).toEqual(failWith("Forbidden"));
      expect(await db.select().from(reactions)).toHaveLength(0);
    }),
  );

  it("POST without an Origin header returns 403", () =>
    withTestDb(async (db) => {
      await publish("hello");

      expect((await send({ origin: null })).status).toBe(403);
      expect(await db.select().from(reactions)).toHaveLength(0);
    }));

  it("POST for a draft post returns 404 and writes no row", () =>
    withTestDb(async (db) => {
      await createPost(input({ slug: "secret" }));

      const response = await send({ slug: "secret" });

      expect(response.status).toBe(404);
      expect(await bodyOf(response)).toEqual(failWith("Post not found"));
      expect(await db.select().from(reactions)).toHaveLength(0);
    }));

  it("POST for an unknown slug returns 404", () =>
    withTestDb(async () => {
      expect((await send({ slug: "nope" })).status).toBe(404);
    }));

  it.each([
    ["an unknown emoji", { emoji: "poop", active: true }],
    ["a missing active flag", { emoji: "heart" }],
    ["a non-boolean active flag", { emoji: "heart", active: "yes" }],
    ["extra keys", { emoji: "heart", active: true, postId: "x" }],
    ["a non-object body", [1, 2]],
    ["invalid JSON", "{not json"],
    ["an empty body", ""],
  ])("rejects %s with 400 and no row", (_label, body) =>
    withTestDb(async (db) => {
      await publish("hello");

      const response = await send({ body });

      expect(response.status).toBe(400);
      expect(await bodyOf(response)).toEqual(failWith("Invalid reaction"));
      expect(await db.select().from(reactions)).toHaveLength(0);
    }),
  );

  function streamRequest(
    body: ReadableStream<Uint8Array>,
    extraHeaders: Record<string, string> = {},
  ): NextRequest {
    const init = {
      method: "POST",
      headers: { origin: ORIGIN, cookie: `vid=${VID}`, ...extraHeaders },
      body,
      duplex: "half",
    };
    return new NextRequest(
      `${ORIGIN}/api/posts/hello/reactions`,
      init as ConstructorParameters<typeof NextRequest>[1],
    );
  }

  describe("body size", () => {
    const validBody = JSON.stringify({ emoji: "heart", active: true });

    function streamed(
      chunks: number,
      chunkBytes: number,
      onPull: () => void,
      headers: Record<string, string> = {},
    ): NextRequest {
      let sent = 0;
      const stream = new ReadableStream<Uint8Array>(
        {
          pull(controller) {
            onPull();
            sent += 1;
            controller.enqueue(new Uint8Array(chunkBytes).fill(0x20));
            if (sent >= chunks) controller.close();
          },
        },
        { highWaterMark: 0 },
      );
      return streamRequest(stream, { "x-forwarded-for": "198.51.100.7", ...headers });
    }

    it("rejects an oversized Content-Length with 413 before reading the body", () =>
      withTestDb(async (db) => {
        await publish("hello");
        let pulls = 0;
        const request = streamed(1, 10, () => (pulls += 1), { "content-length": "5000" });

        const response = await POST(request, contextFor("hello"));

        expect(response.status).toBe(413);
        expect(await bodyOf(response)).toEqual(failWith("Request too large"));
        expect(pulls).toBe(0);
        expect(await db.select().from(reactions)).toHaveLength(0);
      }));

    it("rejects an oversized streamed body with 413 and stops reading it", () =>
      withTestDb(async (db) => {
        await publish("hello");
        let pulls = 0;

        const response = await POST(
          streamed(1000, 512, () => (pulls += 1)),
          contextFor("hello"),
        );

        expect(response.status).toBe(413);
        expect(pulls).toBeLessThan(10);
        expect(await db.select().from(reactions)).toHaveLength(0);
      }));

    it("accepts a small streamed body", () =>
      withTestDb(async (db) => {
        await publish("hello");
        const request = streamRequest(new Blob([validBody]).stream());

        expect((await POST(request, contextFor("hello"))).status).toBe(200);
        expect(await db.select().from(reactions)).toHaveLength(1);
      }));

    it("ignores a garbage Content-Length and still bounds the stream", () =>
      withTestDb(async () => {
        await publish("hello");
        const request = streamed(1000, 512, () => undefined, { "content-length": "abc" });

        expect((await POST(request, contextFor("hello"))).status).toBe(413);
      }));

    it("counts bytes, not characters", () =>
      withTestDb(async () => {
        await publish("hello");
        const body = JSON.stringify({ emoji: "heart", active: true, pad: "�".repeat(600) });

        expect((await send({ body })).status).toBe(413);
      }));
  });

  describe("slug parameter", () => {
    it.each(["Bad_Slug", "a".repeat(201), "a--b", "-a", "../x", "a b"])(
      "returns 404 for %j without querying posts",
      (slug) =>
        withTestDb(async (db) => {
          const select = vi.spyOn(db, "select");

          expect((await send({ slug })).status).toBe(404);
          expect((await fetchSummary(slug)).status).toBe(404);
          expect(select).not.toHaveBeenCalled();
        }),
    );
  });

  describe("rate limiting", () => {
    // Windows are wall-clock minutes; a slow suite crossing a minute boundary resets the count mid-test.
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-01-01T00:00:10.000Z"));
    });

    it("buckets IPv6 clients by /64 so rotating addresses does not help", () =>
      withTestDb(async () => {
        await publish("hello");
        for (let i = 0; i < 30; i += 1) {
          expect((await send({ ip: `2001:db8:1:2::${i + 1}` })).status).toBe(200);
        }

        expect((await send({ ip: "2001:db8:1:2:ffff::1" })).status).toBe(429);
        expect((await send({ ip: "2001:db8:1:3::1" })).status).toBe(200);
      }));

    it("treats an IPv4-mapped IPv6 address as the same client as its IPv4", () =>
      withTestDb(async () => {
        await publish("hello");
        for (let i = 0; i < 30; i += 1) await send({ ip: "198.51.100.9" });

        expect((await send({ ip: "::ffff:198.51.100.9" })).status).toBe(429);
      }));

    it("the 31st request in a window returns 429 with Retry-After", () =>
      withTestDb(async () => {
        await publish("hello");
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2026-01-01T00:00:10.000Z"));

        for (let i = 0; i < 30; i += 1) expect((await send()).status).toBe(200);
        const response = await send();

        expect(response.status).toBe(429);
        expect(response.headers.get("retry-after")).toBe("50");
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(await bodyOf(response)).toEqual(failWith("Too many requests"));
      }));

    it("resets in the next window", () =>
      withTestDb(async () => {
        await publish("hello");
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2026-01-01T00:00:10.000Z"));
        for (let i = 0; i < 31; i += 1) await send();

        vi.setSystemTime(new Date("2026-01-01T00:01:00.000Z"));

        expect((await send()).status).toBe(200);
      }));

    it("limits each client address separately", () =>
      withTestDb(async () => {
        await publish("hello");
        for (let i = 0; i < 31; i += 1) await send({ ip: "198.51.100.1" });

        expect((await send({ ip: "198.51.100.1" })).status).toBe(429);
        expect((await send({ ip: "198.51.100.2" })).status).toBe(200);
      }));

    it("counts requests for unknown slugs and invalid bodies too", () =>
      withTestDb(async () => {
        for (let i = 0; i < 30; i += 1) await send({ slug: "nope", body: "{bad" });

        expect((await send({ slug: "nope", body: "{bad" })).status).toBe(429);
      }));

    it("does not spend the limit on requests from a foreign origin", () =>
      withTestDb(async () => {
        await publish("hello");
        for (let i = 0; i < 40; i += 1) await send({ origin: "https://evil.example" });

        expect((await send()).status).toBe(200);
      }));

    it("stores only a hash of the client address", () =>
      withTestDb(async (db) => {
        await send({ ip: "203.0.113.9" });

        const [row] = await db.select().from(rateLimits);
        expect(row?.key).toMatch(/^react:[0-9a-f]{64}$/);
        expect(row?.key).not.toContain("203.0.113.9");
      }));
  });

  it("answers 500 with a generic message and logs the cause", () =>
    withTestDb(async (db) => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.spyOn(db, "select").mockImplementation(() => {
        throw new Error("connection to 10.0.0.5 refused");
      });

      const response = await send();

      expect(response.status).toBe(500);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await bodyOf(response)).toEqual(failWith("Something went wrong"));
      expect(logged).toHaveBeenCalled();
    }));
});

describe("GET /api/posts/:slug/reactions", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("issues a visitor cookie when none is present", () =>
    withTestDb(async () => {
      await publish("hello");

      const response = await fetchSummary("hello");

      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await bodyOf(response)).toEqual({
        success: true,
        data: { counts: { thumbsup: 0, heart: 0, fire: 0, tada: 0, thinking: 0 }, mine: [] },
      });
      const cookie = response.headers.get("set-cookie") ?? "";
      expect(cookie.split(";")[0]).toMatch(new RegExp(`^vid=${UUID_V4}$`));
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=lax/i);
      expect(cookie).toMatch(/Path=\//i);
      expect(cookie).toMatch(/Max-Age=31536000/i);
      expect(cookie).not.toMatch(/Secure/i);
    }));

  it("marks the cookie Secure in production", () =>
    withTestDb(async () => {
      await publish("hello");
      vi.stubEnv("NODE_ENV", "production");

      const response = await fetchSummary("hello");

      expect(response.headers.get("set-cookie")).toMatch(/Secure/i);
    }));

  it("keeps an existing cookie and returns that visitor's reactions", () =>
    withTestDb(async () => {
      await publish("hello");
      await send();

      const response = await fetchSummary("hello", { cookie: `vid=${VID}` });

      expect(response.headers.get("set-cookie")).toBeNull();
      const body = await bodyOf(response);
      expect(body.data).toMatchObject({ mine: ["heart"], counts: { heart: 1 } });
    }));

  it("replaces a malformed cookie so the visitor is not stuck", () =>
    withTestDb(async () => {
      await publish("hello");

      const response = await fetchSummary("hello", { cookie: "vid=garbage" });

      expect(response.headers.get("set-cookie")).toMatch(new RegExp(`^vid=${UUID_V4}`));
    }));

  it("returns 404 without a cookie for a draft or unknown slug", () =>
    withTestDb(async () => {
      await createPost(input({ slug: "secret" }));

      for (const slug of ["secret", "nope"]) {
        const response = await fetchSummary(slug);
        expect(response.status).toBe(404);
        expect(response.headers.get("set-cookie")).toBeNull();
      }
    }));

  it("is neither origin-checked nor rate-limited", () =>
    withTestDb(async (db) => {
      await publish("hello");

      for (let i = 0; i < 35; i += 1) {
        const response = await fetchSummary("hello", { origin: "https://evil.example" });
        expect(response.status).toBe(200);
      }
      expect(await db.select().from(rateLimits)).toHaveLength(0);
    }));

  it("answers 500 with a generic message when the lookup fails", () =>
    withTestDb(async (db) => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.spyOn(db, "select").mockImplementation(() => {
        throw new Error("boom");
      });

      const response = await fetchSummary("hello");

      expect(response.status).toBe(500);
      expect(await bodyOf(response)).toEqual(failWith("Something went wrong"));
    }));
});
