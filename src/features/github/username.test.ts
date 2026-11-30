import { describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ read: (): string => "octo" }));

vi.mock("@/env", () => ({
  env: {
    get GITHUB_USERNAME() {
      return env.read();
    },
  },
}));

import { githubUsername } from "./username";

describe("githubUsername", () => {
  it("returns the configured username", () => {
    env.read = () => "octo";
    expect(githubUsername()).toBe("octo");
  });

  it("returns null instead of throwing when the env is missing or invalid", () => {
    env.read = () => {
      throw new Error("Missing or invalid environment variables: GITHUB_USERNAME");
    };
    expect(githubUsername()).toBeNull();
  });
});
