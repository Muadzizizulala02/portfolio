export const E2E_PORT = 3200;
export const BASE_URL = `http://localhost:${E2E_PORT}`;

const ADMIN_DATABASE_URL =
  process.env.E2E_ADMIN_DATABASE_URL ?? "postgres://portfolio:portfolio@127.0.0.1:5432/postgres";
const E2E_DATABASE_NAME = "portfolio_e2e";

export const E2E_DATABASE_URL = ADMIN_DATABASE_URL.replace(/\/[^/]*$/, `/${E2E_DATABASE_NAME}`);
export const MAINTENANCE_DATABASE_URL = ADMIN_DATABASE_URL;
export const DATABASE_NAME = E2E_DATABASE_NAME;

export const OWNER_GITHUB_ID = "424242";
export const AUTH_SECRET = "e2e-only-auth-secret-not-for-production-use";

// Dummy values only: the specs never need a real credential.
export const APP_ENV: Record<string, string> = {
  E2E: "1",
  NODE_ENV: "production",
  SITE_URL: BASE_URL,
  DATABASE_URL: E2E_DATABASE_URL,
  AUTH_SECRET,
  AUTH_TRUST_HOST: "true",
  AUTH_GITHUB_ID: "e2e-github-client-id",
  AUTH_GITHUB_SECRET: "e2e-github-client-secret",
  OWNER_GITHUB_ID,
  S3_ENDPOINT: "http://127.0.0.1:9",
  S3_REGION: "auto",
  S3_ACCESS_KEY_ID: "e2e-access-key",
  S3_SECRET_ACCESS_KEY: "e2e-secret-key",
  S3_BUCKET: "e2e-bucket",
  PUBLIC_MEDIA_BASE_URL: "http://127.0.0.1:9/media",
  GITHUB_TOKEN: "e2e-github-token",
  GITHUB_USERNAME: "e2e-user",
};
