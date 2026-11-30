import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach, describe, expect, it } from "vitest";
import { s3Storage } from "./s3";
import { ObjectNotFoundError } from "./types";

const s3Mock = mockClient(S3Client);

const config = {
  S3_ENDPOINT: "http://localhost:9000",
  S3_REGION: "auto",
  S3_ACCESS_KEY_ID: "access",
  S3_SECRET_ACCESS_KEY: "secret",
  S3_BUCKET: "portfolio",
};

function objects(prefix: string, count: number, offset = 0) {
  return Array.from({ length: count }, (_, index) => ({ Key: `${prefix}${offset + index}` }));
}

describe("s3Storage", () => {
  beforeEach(() => s3Mock.reset());

  it("presigns PUT with content type and length", async () => {
    const url = new URL(
      await s3Storage(config).createUploadUrl("media/abc/original", "image/png", 2048),
    );
    expect(url.origin).toBe("http://localhost:9000");
    expect(url.pathname).toBe("/portfolio/media/abc/original");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
    const signed = url.searchParams.get("X-Amz-SignedHeaders") ?? "";
    expect(signed).toContain("content-type");
    expect(signed).toContain("content-length");
  });

  it("does not embed a checksum of the empty body in the presigned url", async () => {
    const url = new URL(
      await s3Storage(config).createUploadUrl("media/abc/original", "image/png", 5),
    );
    const names = [...url.searchParams.keys()].map((name) => name.toLowerCase());
    expect(names.filter((name) => name.startsWith("x-amz-checksum-"))).toEqual([]);
    expect(names).not.toContain("x-amz-sdk-checksum-algorithm");
  });

  it("puts an object with its content type", async () => {
    s3Mock.on(PutObjectCommand).resolves({});
    await s3Storage(config).put("media/abc/320.webp", Buffer.from("x"), "image/webp");
    expect(s3Mock.commandCalls(PutObjectCommand)[0]?.args[0].input).toMatchObject({
      Bucket: "portfolio",
      Key: "media/abc/320.webp",
      ContentType: "image/webp",
    });
  });

  it("reads an object into a buffer", async () => {
    s3Mock.on(GetObjectCommand).resolves({
      Body: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) } as never,
    });
    expect([...(await s3Storage(config).get("media/abc/original"))]).toEqual([1, 2, 3]);
  });

  it("asks only for the first bytes of an object", async () => {
    s3Mock.on(GetObjectCommand).resolves({
      Body: { transformToByteArray: async () => new Uint8Array([1, 2]) } as never,
    });
    expect([...(await s3Storage(config).getStart("media/abc/original", 2))]).toEqual([1, 2]);
    expect(s3Mock.commandCalls(GetObjectCommand)[0]?.args[0].input).toMatchObject({
      Range: "bytes=0-1",
    });
  });

  it("reports a missing object with a typed error", async () => {
    s3Mock.on(GetObjectCommand).rejects(new NoSuchKey({ message: "missing", $metadata: {} }));
    await expect(s3Storage(config).get("media/abc/original")).rejects.toBeInstanceOf(
      ObjectNotFoundError,
    );
  });

  it("rethrows other read failures untouched", async () => {
    s3Mock.on(GetObjectCommand).rejects(new Error("boom"));
    await expect(s3Storage(config).get("k")).rejects.toThrow("boom");
  });

  it("fails when the response has no body", async () => {
    s3Mock.on(GetObjectCommand).resolves({});
    await expect(s3Storage(config).get("k")).rejects.toBeInstanceOf(ObjectNotFoundError);
  });

  it("deletes every page of a prefix listing", async () => {
    s3Mock
      .on(ListObjectsV2Command, { Prefix: "media/abc/" })
      .resolvesOnce({
        Contents: objects("media/abc/", 2),
        IsTruncated: true,
        NextContinuationToken: "t1",
      })
      .resolvesOnce({ Contents: objects("media/abc/", 1, 2), IsTruncated: false });
    s3Mock.on(DeleteObjectsCommand).resolves({});

    await s3Storage(config).deletePrefix("media/abc/");

    const lists = s3Mock.commandCalls(ListObjectsV2Command).map((call) => call.args[0].input);
    expect(lists[1]?.ContinuationToken).toBe("t1");
    const deleted = s3Mock
      .commandCalls(DeleteObjectsCommand)
      .flatMap((call) => call.args[0].input.Delete?.Objects ?? []);
    expect(deleted.map((o) => o.Key)).toEqual(["media/abc/0", "media/abc/1", "media/abc/2"]);
  });

  it("splits deletes into batches of 1000", async () => {
    s3Mock.on(ListObjectsV2Command).resolves({ Contents: objects("p/", 1001), IsTruncated: false });
    s3Mock.on(DeleteObjectsCommand).resolves({});

    await s3Storage(config).deletePrefix("p/");

    const sizes = s3Mock
      .commandCalls(DeleteObjectsCommand)
      .map((call) => call.args[0].input.Delete?.Objects?.length);
    expect(sizes).toEqual([1000, 1]);
  });

  it("does nothing when the prefix is empty", async () => {
    s3Mock.on(ListObjectsV2Command).resolves({});
    await s3Storage(config).deletePrefix("p/");
    expect(s3Mock.commandCalls(DeleteObjectsCommand)).toHaveLength(0);
  });

  it("throws when S3 reports per-object delete errors", async () => {
    s3Mock.on(ListObjectsV2Command).resolves({ Contents: objects("p/", 1), IsTruncated: false });
    s3Mock.on(DeleteObjectsCommand).resolves({ Errors: [{ Key: "p/0", Message: "denied" }] });
    await expect(s3Storage(config).deletePrefix("p/")).rejects.toThrow(/p\/0/);
  });

  it("refuses to delete with an empty prefix", async () => {
    await expect(s3Storage(config).deletePrefix("")).rejects.toThrow(/prefix/i);
  });
});
