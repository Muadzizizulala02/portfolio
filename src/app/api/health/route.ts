import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { checkDatabase } from "@/db/health";

export const dynamic = "force-dynamic";

export async function GET() {
  if (await checkDatabase(db)) {
    return NextResponse.json({ success: true, data: { db: "ok" } });
  }
  return NextResponse.json({ success: false, error: "database unreachable" }, { status: 503 });
}
