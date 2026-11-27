import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const s3Storage = vi.hoisted(() => vi.fn(() => ({ kind: "s3" })));
vi.mock("./s3", () => ({ s3Storage }));

const validEnv: Record<string, string> = {
  DATABASE_URL: "postgres://u:p@localhost:5432/db",
  AUTH_SECRET: "secret",
  AUTH_GITHUB_ID: "id",
  AUTH_GITHUB_SECRET: "gh-secret",
  OWNER_GITHUB_ID: "1",
  S3_ENDPOINT: "http://localhost:9000",
  S3_ACCESS_KEY_ID: "k",
  S3_SECRET_ACCESS_KEY: "s",
  S3_BUCKET: "b",
  PUBLIC_MEDIA_BASE_URL: "http://localhost:9000/b",
  GITHUB_TOKEN: "t",
  GITHUB_USERNAME: "u",
  SITE_URL: "http://localhost:3000",
};

describe("getStorage", () => {
  beforeEach(() => {
    vi.resetModules();
    s3Storage.mockClear();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("returns one shared in-memory store when E2E=1", async () => {
    vi.stubEnv("E2E", "1");
    const { getStorage } = await import("./index");
    expect(getStorage()).toBe(getStorage());
    expect(s3Storage).not.toHaveBeenCalled();
  });

  it("creates the s3 adapter lazily and only once otherwise", async () => {
    vi.stubEnv("E2E", "");
    for (const [key, value] of Object.entries(validEnv)) vi.stubEnv(key, value);
    const { getStorage } = await import("./index");
    expect(s3Storage).not.toHaveBeenCalled();
    expect(getStorage()).toBe(getStorage());
    expect(s3Storage).toHaveBeenCalledTimes(1);
  });
});
