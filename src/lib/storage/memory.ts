import "server-only";
import { ObjectNotFoundError, type ObjectStorage } from "./types";

export interface MemoryStorage extends ObjectStorage {
  keys(): string[];
  contentTypeOf(key: string): string | undefined;
  acceptUpload(uploadUrl: string, body: Buffer): Promise<void>;
}

const UPLOAD_URL_PREFIX = "memory://upload/";

export function memoryStorage(): MemoryStorage {
  const objects = new Map<string, { body: Buffer; contentType: string }>();
  const pendingTypes = new Map<string, string>();

  const put: ObjectStorage["put"] = async (key, body, contentType) => {
    objects.set(key, { body: Buffer.from(body), contentType });
  };

  const get: ObjectStorage["get"] = async (key) => {
    const object = objects.get(key);
    if (!object) throw new ObjectNotFoundError(key);
    return Buffer.from(object.body);
  };

  return {
    put,
    get,
    getStart: async (key, length) => (await get(key)).subarray(0, length),
    async createUploadUrl(key, contentType) {
      pendingTypes.set(key, contentType);
      return `${UPLOAD_URL_PREFIX}${key}`;
    },
    async deletePrefix(prefix) {
      for (const key of [...objects.keys()]) {
        if (key.startsWith(prefix)) objects.delete(key);
      }
    },
    keys: () => [...objects.keys()],
    contentTypeOf: (key) => objects.get(key)?.contentType,
    async acceptUpload(uploadUrl, body) {
      const key = uploadUrl.slice(UPLOAD_URL_PREFIX.length);
      await put(key, body, pendingTypes.get(key) ?? "application/octet-stream");
    },
  };
}
