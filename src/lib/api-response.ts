import { NextResponse } from "next/server";

export type ApiResponse<T> = { success: boolean; data?: T; error?: string };

function withNoStore(init: ResponseInit = {}): ResponseInit {
  return { ...init, headers: { ...init.headers, "Cache-Control": "no-store" } as HeadersInit };
}

export function apiData<T>(data: T): NextResponse {
  const body: ApiResponse<T> = { success: true, data };
  return NextResponse.json(body, withNoStore());
}

export function apiError(
  error: string,
  status: number,
  headers: Record<string, string> = {},
): NextResponse {
  const body: ApiResponse<never> = { success: false, error };
  return NextResponse.json(body, withNoStore({ status, headers }));
}
