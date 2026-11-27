function codeOf(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null || !("code" in value)) return undefined;
  return typeof value.code === "string" ? value.code : undefined;
}

// Drizzle may wrap the driver error, leaving the Postgres SQLSTATE on `cause`.
export function pgErrorCode(err: unknown): string | undefined {
  const direct = codeOf(err);
  if (direct !== undefined) return direct;
  return typeof err === "object" && err !== null && "cause" in err ? codeOf(err.cause) : undefined;
}

export const UNIQUE_VIOLATION = "23505";
export const FOREIGN_KEY_VIOLATION = "23503";
export const RESTRICT_VIOLATION = "23001";
