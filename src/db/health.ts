import { sql } from "drizzle-orm";
import type { AppDb } from "./client";

const TIMEOUT_MS = 2000;

export async function checkDatabase(db: AppDb): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("database health check timed out")), TIMEOUT_MS);
  });

  try {
    await Promise.race([db.execute(sql`select 1`), timeout]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
