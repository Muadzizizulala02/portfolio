export interface ObjectStorage {
  createUploadUrl(key: string, contentType: string, bytes: number): Promise<string>;
  get(key: string): Promise<Buffer>;
  getStart(key: string, length: number): Promise<Buffer>;
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  deletePrefix(prefix: string): Promise<void>;
}

export class ObjectNotFoundError extends Error {
  constructor(key: string) {
    super(`Object not found: ${key}`);
    this.name = "ObjectNotFoundError";
  }
}
