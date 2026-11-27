import { describe, expect, it } from "vitest";
import { parseGithubRepo } from "./github-repo";

describe("parseGithubRepo", () => {
  it.each([
    ["vercel/next.js", "vercel/next.js"],
    ["  vercel/next.js  ", "vercel/next.js"],
    ["https://github.com/vercel/next.js", "vercel/next.js"],
    ["https://github.com/vercel/next.js/tree/canary", "vercel/next.js"],
    ["https://www.github.com/vercel/next.js/", "vercel/next.js"],
    ["https://github.com/vercel/next.js.git", "vercel/next.js"],
    ["https://github.com/vercel/next.js?tab=readme#top", "vercel/next.js"],
    ["octo-cat/hello_world-1", "octo-cat/hello_world-1"],
  ])("parses %s", (input, expected) => {
    expect(parseGithubRepo(input)).toBe(expected);
  });

  it.each([
    "not a repo",
    "",
    "vercel",
    "vercel/",
    "/next.js",
    "vercel/next.js/extra",
    "https://github.com/vercel",
    "https://gitlab.com/vercel/next.js",
    "https://github.com.evil.example/vercel/next.js",
    "http://github.com/vercel/next.js",
    "javascript:alert(1)",
    "-bad/next.js",
    "vercel/..",
    "vercel/.",
    "ver cel/next.js",
  ])("rejects %s", (input) => {
    expect(parseGithubRepo(input)).toBeNull();
  });
});
