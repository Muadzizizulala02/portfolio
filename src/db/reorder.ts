import { eq, type SQL } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { db } from "./client";

type ReorderableTable = PgTable & { id: AnyPgColumn; position: AnyPgColumn };

function isSameIdSet(current: readonly string[], next: readonly string[]): boolean {
  const known = new Set(current);
  return (
    next.length === current.length &&
    new Set(next).size === next.length &&
    next.every((id) => known.has(id))
  );
}

// Writes nothing and returns false unless `ids` is exactly the scoped set of current ids.
export async function reorderRows(
  table: ReorderableTable,
  scope: SQL | undefined,
  ids: readonly string[],
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const current = await tx.select({ id: table.id }).from(table).where(scope);
    const currentIds = current.map((row) => String(row.id));
    if (!isSameIdSet(currentIds, ids)) return false;
    for (const [position, id] of ids.entries()) {
      await tx.update(table).set({ position }).where(eq(table.id, id));
    }
    return true;
  });
}
