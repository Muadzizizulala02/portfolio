import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { contributionLevel, getContributionCalendar, quartileThresholds } from "./contributions";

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
const NOW = new Date("2026-11-27T10:30:00Z");

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

type Body = ReturnType<typeof calendarBody>;

function calendarBody(weeks: number[][], total = 0) {
  let day = 0;
  return {
    data: {
      user: {
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: total as number | undefined | string,
            weeks: weeks.map((counts) => ({
              contributionDays: counts.map((contributionCount) => ({
                date: new Date(Date.UTC(2026, 0, 1 + day++)).toISOString().slice(0, 10),
                contributionCount: contributionCount as number | string,
              })),
            })),
          },
        },
      },
    },
  };
}

const calendarOf = (body: Body) => body.data.user.contributionsCollection.contributionCalendar;

function firstDay(body: Body) {
  const day = calendarOf(body).weeks[0]?.contributionDays[0];
  if (!day) throw new Error("fixture has no days");
  return day;
}

const levelsFor = async (counts: number[]) => {
  fetchMock.mockResolvedValue(json(200, calendarBody([counts])));
  const calendar = await getContributionCalendar("octo", NOW);
  return calendar?.weeks.flat().map((cell) => cell.level);
};

describe("quartileThresholds", () => {
  it("uses nearest-rank 25th, 50th and 75th percentiles of sorted counts", () => {
    expect(quartileThresholds([1, 2, 3, 4, 5, 6, 7, 8])).toEqual([2, 4, 6]);
    expect(quartileThresholds([1, 1, 1, 1, 1000])).toEqual([1, 1, 1]);
    expect(quartileThresholds([5])).toEqual([5, 5, 5]);
  });

  it("returns zeros when there are no non-zero counts", () => {
    expect(quartileThresholds([])).toEqual([0, 0, 0]);
  });
});

describe("contributionLevel", () => {
  it("maps 0 to 0 and non-zero counts by <= q1, <= q2, <= q3, else 4", () => {
    const thresholds = [2, 4, 6] as const;
    const levels = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((count) => contributionLevel(count, thresholds));

    expect(levels).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe("getContributionCalendar", () => {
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

  it("maps the GraphQL calendar to weeks of { date, count, level }", async () => {
    fetchMock.mockResolvedValue(json(200, calendarBody([[0, 3], [5]], 8)));

    const calendar = await getContributionCalendar("octo", NOW);

    expect(calendar).toEqual({
      total: 8,
      weeks: [
        [
          { date: "2026-01-01", count: 0, level: 0 },
          { date: "2026-01-02", count: 3, level: 1 },
        ],
        [{ date: "2026-01-03", count: 5, level: 3 }],
      ],
    });
  });

  it("posts an authenticated cached query for the 12 months ending today (UTC)", async () => {
    fetchMock.mockResolvedValue(json(200, calendarBody([[1]], 1)));

    await getContributionCalendar("octo", NOW);

    const { url, init } = requestAt();
    expect(url).toBe("https://api.github.com/graphql");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      Authorization: "Bearer test-token",
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "portfolio-site",
      "Content-Type": "application/json",
    });
    expect(init.next).toEqual({ revalidate: 21600 });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const body = JSON.parse(String(init.body));
    expect(body.query).toContain("contributionsCollection(from: $from, to: $to)");
    expect(body.variables).toEqual({
      login: "octo",
      from: "2025-11-28T00:00:00Z",
      to: "2026-11-27T23:59:59Z",
    });
  });

  it("sends an identical body all day so the fetch cache key is stable", async () => {
    fetchMock.mockImplementation(async () => json(200, calendarBody([[1]], 1)));

    await getContributionCalendar("octo", new Date("2026-11-27T00:00:01Z"));
    await getContributionCalendar("octo", new Date("2026-11-27T23:59:00Z"));

    expect(requestAt(0).init.body).toBe(requestAt(1).init.body);
  });

  it("keeps the range within one year on a leap day", async () => {
    fetchMock.mockResolvedValue(json(200, calendarBody([[1]], 1)));

    await getContributionCalendar("octo", new Date("2028-02-29T12:00:00Z"));

    const { from, to } = JSON.parse(String(requestAt().init.body)).variables;
    const span = Date.parse(to) - Date.parse(from);
    expect(span).toBeLessThanOrEqual(366 * 24 * 60 * 60 * 1000);
    expect(to).toBe("2028-02-29T23:59:59Z");
  });

  it("buckets counts into levels 0-4 by quartile", async () => {
    expect(await levelsFor([0, 1, 2, 3, 4, 5, 6, 7, 8])).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it("gives every cell level 0 when all counts are zero", async () => {
    expect(await levelsFor([0, 0, 0])).toEqual([0, 0, 0]);
  });

  it("gives a single non-zero count level 1", async () => {
    expect(await levelsFor([0, 7, 0])).toEqual([0, 1, 0]);
  });

  it("gives equal non-zero counts level 1", async () => {
    expect(await levelsFor([4, 4, 0, 4])).toEqual([1, 1, 0, 1]);
  });

  it("keeps an extreme outlier from flattening the other counts", async () => {
    expect(await levelsFor([1, 1, 1, 1, 1000])).toEqual([1, 1, 1, 1, 4]);
  });

  it.each([401, 403, 404, 500])("returns null on HTTP %i", async (status) => {
    fetchMock.mockResolvedValue(json(status, { message: "secret body text" }));

    expect(await getContributionCalendar("octo", NOW)).toBeNull();
    expect(consoleError).toHaveBeenCalledWith("GitHub request failed", status);
  });

  it("returns null when the GraphQL response has errors", async () => {
    fetchMock.mockResolvedValue(
      json(200, { ...calendarBody([[1]], 1), errors: [{ message: "RATE_LIMITED" }] }),
    );

    expect(await getContributionCalendar("octo", NOW)).toBeNull();
  });

  it("returns null when the user does not exist", async () => {
    fetchMock.mockResolvedValue(json(200, { data: { user: null } }));

    expect(await getContributionCalendar("ghost", NOW)).toBeNull();
  });

  it("returns null on a network error, a timeout and invalid JSON", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    fetchMock.mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 200 }));

    expect(await getContributionCalendar("octo", NOW)).toBeNull();
    expect(await getContributionCalendar("octo", NOW)).toBeNull();
    expect(await getContributionCalendar("octo", NOW)).toBeNull();
  });

  it.each([
    [
      "a string count",
      (body: Body) => {
        firstDay(body).contributionCount = "1";
      },
    ],
    [
      "a malformed date",
      (body: Body) => {
        firstDay(body).date = "soon";
      },
    ],
    [
      "a well-shaped but impossible date",
      (body: Body) => {
        firstDay(body).date = "2026-13-45";
      },
    ],
    [
      "a missing total",
      (body: Body) => {
        calendarOf(body).totalContributions = undefined;
      },
    ],
  ])("returns null when the response has %s", async (_label, corrupt) => {
    const body = calendarBody([[1]], 1);
    corrupt(body);
    fetchMock.mockResolvedValue(json(200, body));

    expect(await getContributionCalendar("octo", NOW)).toBeNull();
  });

  it("returns null when the environment is missing or invalid", async () => {
    envState.broken = true;

    expect(await getContributionCalendar("octo", NOW)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
