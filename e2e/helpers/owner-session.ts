import { encode } from "next-auth/jwt";
import { AUTH_SECRET, OWNER_GITHUB_ID } from "../env";

// Auth.js uses the unprefixed name over http (@auth/core lib/utils/cookie.js: defaultCookies)
// and feeds the cookie name to encode/decode as the key-derivation salt.
const SESSION_COOKIE_NAME = "authjs.session-token";
const SESSION_SECONDS = 60 * 60;

type SessionCookie = { name: string; value: string };

export async function sessionCookieFor(githubId: string, name: string): Promise<SessionCookie> {
  const value = await encode({
    token: { sub: githubId, name, githubId },
    secret: AUTH_SECRET,
    salt: SESSION_COOKIE_NAME,
    maxAge: SESSION_SECONDS,
  });
  return { name: SESSION_COOKIE_NAME, value };
}

export function ownerSessionCookie(): Promise<SessionCookie> {
  return sessionCookieFor(OWNER_GITHUB_ID, "E2E Owner");
}

export function strangerSessionCookie(): Promise<SessionCookie> {
  return sessionCookieFor("99", "Not The Owner");
}
