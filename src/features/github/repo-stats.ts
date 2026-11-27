import { z } from "zod";
import { parseGithubRepo } from "@/features/projects/github-repo";
import { githubFetch } from "./client";

export type RepoStats = {
  stars: number;
  language: string | null;
  pushedAt: Date;
  url: string;
};

const repoResponse = z.object({
  stargazers_count: z.number().int().nonnegative(),
  language: z.string().nullish(),
  pushed_at: z.iso.datetime({ offset: true }),
});

export async function getRepoStats(repo: string): Promise<RepoStats | null> {
  if (parseGithubRepo(repo) !== repo) return null;
  const [owner, name] = repo.split("/").map(encodeURIComponent);

  const data = await githubFetch(`https://api.github.com/repos/${owner}/${name}`, repoResponse);
  if (!data) return null;

  return {
    stars: data.stargazers_count,
    language: data.language ?? null,
    pushedAt: new Date(data.pushed_at),
    url: `https://github.com/${owner}/${name}`,
  };
}
