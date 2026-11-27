import "server-only";
import { env } from "@/env";
import { memoryStorage } from "./memory";
import { s3Storage } from "./s3";
import type { ObjectStorage } from "./types";

export type { ObjectStorage } from "./types";

let instance: ObjectStorage | undefined;

// E2E runs have no object store, so one in-memory instance is shared across requests.
export function getStorage(): ObjectStorage {
  instance ??= process.env.E2E === "1" ? memoryStorage() : s3Storage(env);
  return instance;
}
