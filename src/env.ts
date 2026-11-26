import { z } from "zod";

const nonEmpty = z.string().min(1);

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  AUTH_SECRET: nonEmpty,
  AUTH_GITHUB_ID: nonEmpty,
  AUTH_GITHUB_SECRET: nonEmpty,
  OWNER_GITHUB_ID: z.string().regex(/^\d+$/),
  S3_ENDPOINT: z.string().url(),
  S3_REGION: nonEmpty.default("auto"),
  S3_ACCESS_KEY_ID: nonEmpty,
  S3_SECRET_ACCESS_KEY: nonEmpty,
  S3_BUCKET: nonEmpty,
  PUBLIC_MEDIA_BASE_URL: z.string().url(),
  GITHUB_TOKEN: nonEmpty,
  GITHUB_USERNAME: nonEmpty,
  SITE_URL: z.string().url(),
});

export type Env = Readonly<z.infer<typeof envSchema>>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
  const result = envSchema.safeParse(present);
  if (!result.success) {
    const names = new Set(result.error.issues.map((issue) => String(issue.path[0])));
    throw new Error(`Missing or invalid environment variables: ${[...names].join(", ")}`);
  }
  return Object.freeze(result.data);
}

let cached: Env | undefined;

function loadEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}

const descriptors = Object.fromEntries(
  Object.keys(envSchema.shape).map((key) => [
    key,
    { enumerable: true, get: () => loadEnv()[key as keyof Env] },
  ]),
);

export const env: Env = Object.freeze(Object.defineProperties({}, descriptors) as Env);
