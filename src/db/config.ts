import * as schema from "./schema";

// Every drizzle() instance and drizzle.config.ts must agree on casing or column names diverge.
export const drizzleConfig = { schema, casing: "snake_case" } as const;
