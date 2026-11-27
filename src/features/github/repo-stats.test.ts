import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRepoStats } from "./repo-stats";

const envState = vi.hoisted(() => ({ broken: false }));

vi.mock("@/env", () => ({
  env: {
    get GITHUB_TOKEN(): string {
      if (envState.broken) throw new Error("Missing or invalid environment variables");
      return "test-token";
    },
  },
}));

const fetchMock = vi.fn();

function requestAt(index = 0): {
  url: string;
  init: RequestInit & { body?: string; next?: unknown };
} {
  const call = fetchMock.mock.calls[index];
  if (!call) throw new Error("fetch was not called");
  return { url: call[0], init: call[1] };
}

const repoBody = {
  stargazers_count: 1234,
  language: "TypeScript",
  pushed_at: "2025-03-12T09:30:00Z",
  html_url: "https://evil.example/phish",
};

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

describe("getRepoStats", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    envState.broken = false;
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("maps a repo response to RepoStats with a url built from validated parts", async () => {
    fetchMock.mockResolvedValue(json(200, repoBody));

    const stats = await getRepoStats("octo/hello");

    expect(stats).toEqual({
      stars: 1234,
      language: "TypeScript",
      pushedAt: new Date("2025-03-12T09:30:00Z"),
      url: "https://github.com/octo/hello",
    });
  });

  it("maps a missing or null language to null", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { ...repoBody, language: null }));
    fetchMock.mockResolvedValueOnce(
      json(200, { stargazers_count: 1, pushed_at: "2025-03-12T09:30:00Z" }),
    );

    expect((await getRepoStats("octo/a"))?.language).toBeNull();
    expect((await getRepoStats("octo/b"))?.language).toBeNull();
  });

  it("requests the repo with auth, API version, a generic user agent and 6h caching", async () => {
    fetchMock.mockResolvedValue(json(200, repoBody));

    await getRepoStats("octo/hello.js");

    const { url, init } = requestAt();
    expect(url).toBe("https://api.github.com/repos/octo/hello.js");
    expect(init.headers).toEqual({
      Authorization: "Bearer test-token",
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "portfolio-site",
    });
    expect(init.next).toEqual({ revalidate: 21600 });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([401, 403, 404, 429, 500, 503])("returns null on HTTP %i", async (status) => {
    fetchMock.mockResolvedValue(json(status, { message: "secret body text" }));

    expect(await getRepoStats("octo/hello")).toBeNull();
    expect(consoleError).toHaveBeenCalledWith("GitHub request failed", status);
  });

  it("returns null on a network error", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    expect(await getRepoStats("octo/hello")).toBeNull();
  });

  it("aborts after 5 seconds and returns null on timeout", async () => {
    const expired = AbortSignal.abort(new DOMException("timed out", "TimeoutError"));
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(expired);
    fetchMock.mockImplementation((_url: string, init: RequestInit) =>
      init.signal?.aborted ? Promise.reject(init.signal.reason) : new Promise<Response>(() => {}),
    );

    expect(await getRepoStats("octo/hello")).toBeNull();
    expect(timeout).toHaveBeenCalledWith(5000);
  });

  it("returns null on invalid JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>not json</html>", { status: 200 }));

    expect(await getRepoStats("octo/hello")).toBeNull();
  });

  it.each([
    ["stars as a string", { ...repoBody, stargazers_count: "1234" }],
    ["negative stars", { ...repoBody, stargazers_count: -1 }],
    ["missing pushed_at", { stargazers_count: 1, language: "Go" }],
    ["unparseable pushed_at", { ...repoBody, pushed_at: "yesterday" }],
    ["a non-object body", ["nope"]],
  ])("returns null when the response has %s", async (_label, body) => {
    fetchMock.mockResolvedValue(json(200, body));

    expect(await getRepoStats("octo/hello")).toBeNull();
  });

  it("returns null when the environment is missing or invalid", async () => {
    envState.broken = true;

    expect(await getRepoStats("octo/hello")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    "",
    "octo",
    "octo/hello/extra",
    "../hello",
    "octo/..",
    "octo/hello.git",
    "-octo/hello",
    "oc to/hello",
    "octo/he llo",
    "https://github.com/octo/hello",
    " octo/hello",
  ])("returns null without fetching for the invalid repo %j", async (repo) => {
    expect(await getRepoStats(repo)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never logs the token or the response body", async () => {
    fetchMock.mockResolvedValueOnce(json(403, { message: "secret body text test-token" }));
    fetchMock.mockRejectedValueOnce(new Error("boom test-token"));

    await getRepoStats("octo/a");
    await getRepoStats("octo/b");

    const logged = JSON.stringify(consoleError.mock.calls);
    expect(consoleError).toHaveBeenCalledTimes(2);
    expect(logged).not.toContain("test-token");
    expect(logged).not.toContain("secret body text");
    expect(logged).not.toContain("boom");
  });
});
