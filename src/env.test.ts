import { afterEach, describe, expect, it, vi } from "vitest";
import { env, parseEnv } from "@/env";

const validSource = {
  DATABASE_URL: "postgres://user:pass@localhost:5432/portfolio",
  AUTH_SECRET: "test-auth-secret",
  AUTH_GITHUB_ID: "github-client-id",
  AUTH_GITHUB_SECRET: "github-client-secret",
  OWNER_GITHUB_ID: "12345",
  S3_ENDPOINT: "http://localhost:9000",
  S3_ACCESS_KEY_ID: "access-key",
  S3_SECRET_ACCESS_KEY: "secret-key",
  S3_BUCKET: "portfolio-media",
  PUBLIC_MEDIA_BASE_URL: "http://localhost:9000/portfolio-media",
  GITHUB_TOKEN: "github-token",
  GITHUB_USERNAME: "octocat",
  SITE_URL: "http://localhost:3000",
};

describe("parseEnv", () => {
  it("parses a complete env and defaults S3_REGION to auto", () => {
    const env = parseEnv(validSource);
    expect(env.S3_REGION).toBe("auto");
    expect(Object.isFrozen(env)).toBe(true);
  });

  it("keeps an explicit S3_REGION", () => {
    expect(parseEnv({ ...validSource, S3_REGION: "eu-west-1" }).S3_REGION).toBe("eu-west-1");
  });

  it("throws naming every missing variable", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL[\s\S]*OWNER_GITHUB_ID/);
  });

  it("rejects a non-numeric OWNER_GITHUB_ID", () => {
    expect(() => parseEnv({ ...validSource, OWNER_GITHUB_ID: "octocat" })).toThrow(
      /OWNER_GITHUB_ID/,
    );
  });

  it("rejects an invalid URL", () => {
    expect(() => parseEnv({ ...validSource, SITE_URL: "not-a-url" })).toThrow(/SITE_URL/);
  });

  it("rejects an empty required variable", () => {
    expect(() => parseEnv({ ...validSource, AUTH_SECRET: "" })).toThrow(/AUTH_SECRET/);
  });
});

describe("env", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is frozen and does not read process.env until a property is accessed", () => {
    expect(Object.isFrozen(env)).toBe(true);
    expect(Object.keys(env)).toContain("DATABASE_URL");
  });

  it("throws on access when variables are missing", () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(() => env.DATABASE_URL).toThrow(/DATABASE_URL/);
  });

  it("returns the validated value once the environment is complete", () => {
    for (const [key, value] of Object.entries(validSource)) vi.stubEnv(key, value);
    expect(env.OWNER_GITHUB_ID).toBe("12345");
    expect(env.S3_REGION).toBe("auto");
  });
});
