import "server-only";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Env } from "@/env";
import { ObjectNotFoundError, type ObjectStorage } from "./types";

export type S3Config = Pick<
  Env,
  "S3_ENDPOINT" | "S3_REGION" | "S3_ACCESS_KEY_ID" | "S3_SECRET_ACCESS_KEY" | "S3_BUCKET"
>;

const UPLOAD_URL_TTL_SECONDS = 300;
// DeleteObjects accepts at most 1000 keys per request.
const DELETE_BATCH_SIZE = 1000;

function chunk<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

export function s3Storage(config: S3Config): ObjectStorage {
  const bucket = config.S3_BUCKET;
  // Path-style addressing keeps one code path for R2 and for a self-hosted S3 behind a single hostname.
  const client = new S3Client({
    endpoint: config.S3_ENDPOINT,
    region: config.S3_REGION,
    forcePathStyle: true,
    // Since SDK v3.729 a presigned PutObject embeds the CRC32 of an empty body, which R2 rejects with BadDigest.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: config.S3_ACCESS_KEY_ID,
      secretAccessKey: config.S3_SECRET_ACCESS_KEY,
    },
  });

  async function listKeys(prefix: string): Promise<string[]> {
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const page = await client.send(
        new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token }),
      );
      for (const object of page.Contents ?? []) if (object.Key) keys.push(object.Key);
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
    return keys;
  }

  async function deleteBatch(keys: string[]): Promise<void> {
    const result = await client.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
      }),
    );
    if (result.Errors?.length) {
      const failed = result.Errors.map((error) => error.Key).join(", ");
      throw new Error(`Failed to delete objects: ${failed}`);
    }
  }

  async function read(key: string, range?: string): Promise<Buffer> {
    try {
      const result = await client.send(
        new GetObjectCommand({ Bucket: bucket, Key: key, Range: range }),
      );
      if (!result.Body) throw new ObjectNotFoundError(key);
      const bytes = await result.Body.transformToByteArray();
      return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    } catch (error) {
      if (error instanceof NoSuchKey) throw new ObjectNotFoundError(key);
      throw error;
    }
  }

  return {
    createUploadUrl: (key, contentType, bytes) =>
      getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          ContentType: contentType,
          ContentLength: bytes,
        }),
        {
          expiresIn: UPLOAD_URL_TTL_SECONDS,
          signableHeaders: new Set(["content-type", "content-length"]),
        },
      ),

    get: (key) => read(key),

    getStart: (key, length) => read(key, `bytes=0-${length - 1}`),

    async put(key, body, contentType) {
      await client.send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }),
      );
    },

    async deletePrefix(prefix) {
      if (!prefix) throw new Error("deletePrefix requires a non-empty prefix");
      for (const batch of chunk(await listKeys(prefix), DELETE_BATCH_SIZE)) {
        await deleteBatch(batch);
      }
    },
  };
}
