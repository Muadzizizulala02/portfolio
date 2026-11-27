const GITHUB_PROVIDER = "github";

export function isOwner(githubId: string | number | undefined, ownerId: string): boolean {
  if (githubId === undefined || ownerId === "") return false;
  return String(githubId) === ownerId;
}

function normalizeGithubId(value: unknown): string | undefined {
  if (typeof value === "number" || typeof value === "string") {
    const id = String(value);
    return id === "" ? undefined : id;
  }
  return undefined;
}

export function allowSignIn(
  provider: string | undefined,
  profileId: unknown,
  ownerId: string,
): boolean {
  return provider === GITHUB_PROVIDER && isOwner(normalizeGithubId(profileId), ownerId);
}

type WithGithubId = { githubId?: string };

function readGithubId(token: object): string | undefined {
  const value = (token as { githubId?: unknown }).githubId;
  return typeof value === "string" && value !== "" ? value : undefined;
}

export function applyProfileToToken<T extends object>(
  token: T,
  provider: string | undefined,
  profile: { id?: unknown } | undefined,
): T & WithGithubId {
  if (provider !== GITHUB_PROVIDER || !profile) return token;
  return { ...token, githubId: normalizeGithubId(profile.id) };
}

export function applyTokenToSession<S extends { user: object }>(
  session: S,
  token: object,
): S & { user: S["user"] & { githubId: string } } {
  return { ...session, user: { ...session.user, githubId: readGithubId(token) ?? "" } };
}
