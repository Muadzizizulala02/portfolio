import type { NextRequest, NextResponse } from "next/server";
import { visitorIdSchema } from "./schema";

export const VISITOR_COOKIE = "vid";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function readVisitorId(request: NextRequest): string | null {
  const parsed = visitorIdSchema.safeParse(request.cookies.get(VISITOR_COOKIE)?.value);
  return parsed.success ? parsed.data : null;
}

export function issueVisitorCookie(response: NextResponse): void {
  response.cookies.set(VISITOR_COOKIE, crypto.randomUUID(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  });
}
