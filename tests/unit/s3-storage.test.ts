import assert from "node:assert/strict";
import test from "node:test";
import {
  catalogStorageKey,
  deleteUploadedObject,
  deleteUploadedPrefix,
  feedbackStorageKey,
  getUploadedObject,
  isS3Enabled,
  putUploadedObject,
  uploadsRoot,
  userStorageKey,
  userStoragePrefix
} from "../../src/server/uploads/storage.ts";
import {
  resolveCredentials,
  s3DeleteObject,
  s3DeletePrefix,
  s3GetObject,
  s3ListPrefix,
  s3PutObject,
  signAndFetchS3
} from "../../src/server/uploads/s3.ts";

test("storage key generators produce expected paths", () => {
  assert.equal(catalogStorageKey("item.png"), "catalog/item.png");
  assert.match(userStorageKey("user-123", "pic.jpg"), /^users\/[a-f0-9]{64}\/pic\.jpg$/);
  assert.match(userStoragePrefix("user-123"), /^users\/[a-f0-9]{64}\/$/);
  assert.equal(feedbackStorageKey("abc/123.png"), "feedback/abc/123.png");
});

test("isS3Enabled reflects AWS_S3_BUCKET environment variable", () => {
  const orig = process.env.AWS_S3_BUCKET;
  try {
    delete process.env.AWS_S3_BUCKET;
    assert.equal(isS3Enabled(), false);
    process.env.AWS_S3_BUCKET = "memoha-bucket";
    assert.equal(isS3Enabled(), true);
  } finally {
    if (orig !== undefined) process.env.AWS_S3_BUCKET = orig;
    else delete process.env.AWS_S3_BUCKET;
  }
});

test("local storage fallback operates smoothly when AWS_S3_BUCKET is absent", async () => {
  const orig = process.env.AWS_S3_BUCKET;
  delete process.env.AWS_S3_BUCKET;
  const testName = "test-s3-fallback.png";
  const key = catalogStorageKey(testName);
  const data = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  try {
    await putUploadedObject(key, data, "image/png");
    const retrieved = await getUploadedObject(key);
    assert.ok(retrieved);
    assert.deepEqual(retrieved, data);

    await deleteUploadedObject(key);
    const afterDelete = await getUploadedObject(key);
    assert.equal(afterDelete, null);
  } finally {
    if (orig !== undefined) process.env.AWS_S3_BUCKET = orig;
    await deleteUploadedObject(key).catch(() => undefined);
  }
});

test("resolveCredentials parses environment variables correctly", async () => {
  const origKey = process.env.AWS_ACCESS_KEY_ID;
  const origSec = process.env.AWS_SECRET_ACCESS_KEY;
  const origTok = process.env.AWS_SESSION_TOKEN;

  try {
    process.env.AWS_ACCESS_KEY_ID = "AKIA_TEST";
    process.env.AWS_SECRET_ACCESS_KEY = "SECRET_TEST";
    delete process.env.AWS_SESSION_TOKEN;

    const creds = await resolveCredentials();
    assert.equal(creds.accessKeyId, "AKIA_TEST");
    assert.equal(creds.secretAccessKey, "SECRET_TEST");
    assert.equal(creds.sessionToken, undefined);
  } finally {
    if (origKey !== undefined) process.env.AWS_ACCESS_KEY_ID = origKey; else delete process.env.AWS_ACCESS_KEY_ID;
    if (origSec !== undefined) process.env.AWS_SECRET_ACCESS_KEY = origSec; else delete process.env.AWS_SECRET_ACCESS_KEY;
    if (origTok !== undefined) process.env.AWS_SESSION_TOKEN = origTok; else delete process.env.AWS_SESSION_TOKEN;
  }
});

test("S3 SigV4 client signs requests and handles S3 responses", async () => {
  const origBucket = process.env.AWS_S3_BUCKET;
  const origRegion = process.env.AWS_REGION;
  const origKey = process.env.AWS_ACCESS_KEY_ID;
  const origSec = process.env.AWS_SECRET_ACCESS_KEY;
  const originalFetch = globalThis.fetch;

  try {
    process.env.AWS_S3_BUCKET = "memoha-bucket";
    process.env.AWS_REGION = "ap-southeast-2";
    process.env.AWS_ACCESS_KEY_ID = "AKIA_MOCK_KEY";
    process.env.AWS_SECRET_ACCESS_KEY = "SECRET_MOCK_KEY";

    let lastRequestUrl = "";
    let lastRequestHeaders: Record<string, string> = {};
    let lastMethod = "";

    // Mock fetch for S3
    globalThis.fetch = (async (url: any, init: any) => {
      lastRequestUrl = String(url);
      lastMethod = init?.method || "GET";
      lastRequestHeaders = init?.headers || {};

      if (lastMethod === "PUT") {
        return new Response(null, { status: 200 });
      }
      if (lastMethod === "GET" && lastRequestUrl.includes("list-type=2")) {
        const xml = `<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
          <Contents><Key>users/test/a.png</Key></Contents>
          <Contents><Key>users/test/b.png</Key></Contents>
          <IsTruncated>false</IsTruncated>
        </ListBucketResult>`;
        return new Response(xml, { status: 200, headers: { "content-type": "application/xml" } });
      }
      if (lastMethod === "GET") {
        return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
      }
      if (lastMethod === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 404 });
    }) as any;

    // Test PUT
    await s3PutObject("test.png", Buffer.from([1, 2, 3]), "image/png");
    assert.equal(lastMethod, "PUT");
    assert.equal(lastRequestUrl, "https://memoha-bucket.s3.ap-southeast-2.amazonaws.com/test.png");
    assert.match(lastRequestHeaders["authorization"], /^AWS4-HMAC-SHA256 Credential=AKIA_MOCK_KEY\/\d{8}\/ap-southeast-2\/s3\/aws4_request/);
    assert.match(lastRequestHeaders["x-amz-date"], /^\d{8}T\d{6}Z$/);
    assert.ok(lastRequestHeaders["x-amz-content-sha256"]);

    // Test GET
    const data = await s3GetObject("test.png");
    assert.ok(data);
    assert.deepEqual(data, Buffer.from([1, 2, 3]));

    // Test List
    const listed = await s3ListPrefix("users/test/");
    assert.deepEqual(listed, ["users/test/a.png", "users/test/b.png"]);

    // Test Delete Prefix
    await s3DeletePrefix("users/test/");

    // Test unified getUploadedObject with S3 enabled
    const unifiedGet = await getUploadedObject("test.png");
    assert.ok(unifiedGet);
    assert.deepEqual(unifiedGet, Buffer.from([1, 2, 3]));
  } finally {
    globalThis.fetch = originalFetch;
    if (origBucket !== undefined) process.env.AWS_S3_BUCKET = origBucket; else delete process.env.AWS_S3_BUCKET;
    if (origRegion !== undefined) process.env.AWS_REGION = origRegion; else delete process.env.AWS_REGION;
    if (origKey !== undefined) process.env.AWS_ACCESS_KEY_ID = origKey; else delete process.env.AWS_ACCESS_KEY_ID;
    if (origSec !== undefined) process.env.AWS_SECRET_ACCESS_KEY = origSec; else delete process.env.AWS_SECRET_ACCESS_KEY;
  }
});

test("resolveCredentials reads secret files when *_FILE env is set", async () => {
  const origKey = process.env.AWS_ACCESS_KEY_ID;
  const origSec = process.env.AWS_SECRET_ACCESS_KEY;
  const origKeyFile = process.env.AWS_ACCESS_KEY_ID_FILE;
  const origSecFile = process.env.AWS_SECRET_ACCESS_KEY_FILE;
  const { writeFileSync, unlinkSync } = await import("node:fs");

  const tmpKeyFile = "/tmp/test_aws_key_id";
  const tmpSecFile = "/tmp/test_aws_sec_key";

  try {
    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
    writeFileSync(tmpKeyFile, "  AKIA_FROM_FILE  \n");
    writeFileSync(tmpSecFile, "  SECRET_FROM_FILE  \n");
    process.env.AWS_ACCESS_KEY_ID_FILE = tmpKeyFile;
    process.env.AWS_SECRET_ACCESS_KEY_FILE = tmpSecFile;

    const creds = await resolveCredentials();
    assert.equal(creds.accessKeyId, "AKIA_FROM_FILE");
    assert.equal(creds.secretAccessKey, "SECRET_FROM_FILE");
  } finally {
    try { unlinkSync(tmpKeyFile); } catch {}
    try { unlinkSync(tmpSecFile); } catch {}
    if (origKey !== undefined) process.env.AWS_ACCESS_KEY_ID = origKey; else delete process.env.AWS_ACCESS_KEY_ID;
    if (origSec !== undefined) process.env.AWS_SECRET_ACCESS_KEY = origSec; else delete process.env.AWS_SECRET_ACCESS_KEY;
    if (origKeyFile !== undefined) process.env.AWS_ACCESS_KEY_ID_FILE = origKeyFile; else delete process.env.AWS_ACCESS_KEY_ID_FILE;
    if (origSecFile !== undefined) process.env.AWS_SECRET_ACCESS_KEY_FILE = origSecFile; else delete process.env.AWS_SECRET_ACCESS_KEY_FILE;
  }
});
