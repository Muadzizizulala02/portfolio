import { formatDate } from "@/lib/date";
import { getRepoStats } from "../repo-stats";

export function formatStars(stars: number): string {
  if (stars < 1000) return String(stars);
  if (stars < 1_000_000) return `${Math.floor(stars / 100) / 10}k`;
  return `${Math.floor(stars / 100_000) / 10}m`;
}

export async function RepoStatsBadge({ repo }: { repo: string }) {
  const stats = await getRepoStats(repo);
  if (!stats) return null;

  return (
    <a
      href={stats.url}
      target="_blank"
      rel="noopener noreferrer"
      className="repo-stats-badge inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
    >
      <span>
        <span aria-hidden="true">★ </span>
        <span data-testid="repo-stars">{formatStars(stats.stars)}</span>
        <span className="sr-only"> stars</span>
      </span>
      {stats.language ? <span>{stats.language}</span> : null}
      <time dateTime={stats.pushedAt.toISOString()}>Updated {formatDate(stats.pushedAt)}</time>
      <span className="sr-only"> (opens in new tab)</span>
    </a>
  );
}
