import type { BrowserContext } from "@playwright/test";
import { BASE_URL } from "../env";

type SessionCookie = { name: string; value: string };

export async function signInWith(context: BrowserContext, cookie: SessionCookie): Promise<void> {
  await context.addCookies([{ ...cookie, url: BASE_URL, httpOnly: true, sameSite: "Lax" }]);
}
