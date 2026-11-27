const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const NAME = /^[A-Za-z0-9._-]{1,100}$/;
const GITHUB_HOSTS = new Set(["github.com", "www.github.com"]);

function toRepo(owner: string | undefined, rawName: string | undefined): string | null {
  if (!owner || !rawName) return null;
  const name = rawName.replace(/\.git$/, "");
  if (!OWNER.test(owner) || !NAME.test(name) || name === "." || name === "..") return null;
  return `${owner}/${name}`;
}

function fromUrl(input: string): string | null {
  if (!URL.canParse(input)) return null;
  const url = new URL(input);
  if (url.protocol !== "https:" || !GITHUB_HOSTS.has(url.hostname)) return null;
  const [owner, name] = url.pathname.split("/").filter(Boolean);
  return toRepo(owner, name);
}

export function parseGithubRepo(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return fromUrl(trimmed);
  const parts = trimmed.split("/");
  return parts.length === 2 ? toRepo(parts[0], parts[1]) : null;
}
