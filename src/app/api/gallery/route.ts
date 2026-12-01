import type { NextRequest } from "next/server";
import { z } from "zod";
import { env } from "@/env";
import { listGalleryPage } from "@/features/gallery/repository";
import { toGalleryView } from "@/features/gallery/view";
import { apiData, apiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

// Nine digits is far beyond any real Gallery and keeps the value safe to send to Postgres.
const offsetSchema = z
  .string()
  .regex(/^\d{1,9}$/)
  .transform(Number);

export async function GET(request: NextRequest): Promise<Response> {
  const offset = offsetSchema.safeParse(request.nextUrl.searchParams.get("offset"));
  if (!offset.success) return apiError("Invalid offset", 400);
  try {
    const { items, hasMore } = await listGalleryPage(offset.data);
    const views = items.map((item) => toGalleryView(item, env.PUBLIC_MEDIA_BASE_URL));
    return apiData({ items: views, hasMore });
  } catch (error) {
    console.error("Gallery request failed:", error);
    return apiError("Something went wrong", 500);
  }
}
