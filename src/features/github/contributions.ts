import { z } from "zod";
import { githubFetch } from "./client";

export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export type ContributionCalendar = {
  total: number;
  weeks: { date: string; count: number; level: ContributionLevel }[][];
};

export type LevelThresholds = readonly [number, number, number];

const GRAPHQL_URL = "https://api.github.com/graphql";

const QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

const calendarResponse = z.object({
  data: z
    .object({
      user: z
        .object({
          contributionsCollection: z.object({
            contributionCalendar: z.object({
              totalContributions: z.number().int().nonnegative(),
              weeks: z.array(
                z.object({
                  contributionDays: z.array(
                    z.object({
                      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
                      contributionCount: z.number().int().nonnegative(),
                    }),
                  ),
                }),
              ),
            }),
          }),
        })
        .nullable(),
    })
    .nullish(),
  errors: z.array(z.unknown()).optional(),
});

// Day-granular bounds keep the request body, and so the fetch cache key, stable for a UTC day.
function lastTwelveMonths(now: Date): { from: string; to: string } {
  const [year, month, day] = [now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()];
  const start = new Date(Date.UTC(year - 1, month, day + 1));
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  return {
    from: `${iso(start)}T00:00:00Z`,
    to: `${iso(new Date(Date.UTC(year, month, day)))}T23:59:59Z`,
  };
}

function nearestRank(sorted: readonly number[], fraction: number): number {
  return sorted[Math.ceil(fraction * sorted.length) - 1] ?? 0;
}

// Nearest-rank percentiles of the sorted non-zero counts: q1 = 25th, q2 = 50th, q3 = 75th.
export function quartileThresholds(nonZeroCounts: readonly number[]): LevelThresholds {
  if (nonZeroCounts.length === 0) return [0, 0, 0];
  const sorted = [...nonZeroCounts].sort((a, b) => a - b);
  return [nearestRank(sorted, 0.25), nearestRank(sorted, 0.5), nearestRank(sorted, 0.75)];
}

export function contributionLevel(count: number, [q1, q2, q3]: LevelThresholds): ContributionLevel {
  if (count === 0) return 0;
  if (count <= q1) return 1;
  if (count <= q2) return 2;
  if (count <= q3) return 3;
  return 4;
}

export async function getContributionCalendar(
  username: string,
  now: Date = new Date(),
): Promise<ContributionCalendar | null> {
  const body = JSON.stringify({
    query: QUERY,
    variables: { login: username, ...lastTwelveMonths(now) },
  });
  const response = await githubFetch(GRAPHQL_URL, calendarResponse, { method: "POST", body });
  const calendar = response?.data?.user?.contributionsCollection.contributionCalendar;
  if (!calendar || response.errors?.length) return null;

  const days = calendar.weeks.map((week) => week.contributionDays);
  const thresholds = quartileThresholds(
    days
      .flat()
      .flatMap(({ contributionCount }) => (contributionCount > 0 ? [contributionCount] : [])),
  );
  return {
    total: calendar.totalContributions,
    weeks: days.map((week) =>
      week.map(({ date, contributionCount }) => ({
        date,
        count: contributionCount,
        level: contributionLevel(contributionCount, thresholds),
      })),
    ),
  };
}
