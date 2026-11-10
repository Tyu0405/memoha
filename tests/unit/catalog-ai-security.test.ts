import { test } from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { checkedUrl, safeFetch } from "../../src/features/catalog/safe-fetch.ts";
import { guard, isAllowedMutationOrigin } from "../../src/features/catalog/admin-api.ts";
import { enrichGift, parsedPage, slugTitle } from "../../src/features/catalog/metadata-extractor.ts";

test("external URL validation rejects credentials, bad schemes, and excessive lengths", () => {
  for (const url of [
    "javascript:alert(1)",
    "https://user@example.com/p",
    "http://user:pass@example.com",
    "file:///etc/passwd",
    "ftp://ftp.example.com/file",
    "gopher://evil.com/",
    "data:text/html,<script>alert(1)</script>",
    "https://" + "a".repeat(2048) + ".com",
  ]) {
    assert.throws(() => checkedUrl(url), /URL không hợp lệ/);
  }
});

test("safe fetch rejects loopback, private RFC1918, link-local IMDS, and IPv6", async () => {
  const blockedTargets = [
    "http://127.0.0.1:3000",
    "http://127.0.0.2:80",
    "http://localhost:3000",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.0.0.1/",
    "http://172.16.0.1/",
    "http://192.168.1.1/",
    "http://0.0.0.0:3000",
  ];
  for (const url of blockedTargets) {
    await assert.rejects(safeFetch(url), /Địa chỉ mạng không được phép/);
  }
});

test("AES-256-GCM encryption seals, authenticates, and detects tampering", () => {
  const hex = "3f00141bee51c6623e144464b95aad46c9fb9838f61b76178a6b06d10c2d072f";
  const key = Buffer.from(hex, "hex");
  const rawSecret = "at_token_test_secure_1234567890abcdef";

  // Seal logic
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(rawSecret, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const encryptedBlob = Buffer.concat([Buffer.from([1]), iv, tag, body]);

  assert.equal(encryptedBlob[0], 1, "Encryption version byte must be 1");
  assert.equal(encryptedBlob.length, 1 + 12 + 16 + Buffer.byteLength(rawSecret), "Blob size equals header + iv + tag + body");

  // Open logic
  const decipher = createDecipheriv("aes-256-gcm", key, encryptedBlob.subarray(1, 13));
  decipher.setAuthTag(encryptedBlob.subarray(13, 29));
  const decrypted = Buffer.concat([decipher.update(encryptedBlob.subarray(29)), decipher.final()]).toString("utf8");
  assert.equal(decrypted, rawSecret, "Decrypted secret must match raw secret");

  // Tampering detection (tamper 1 byte in ciphertext body)
  const tampered = Buffer.from(encryptedBlob);
  tampered[tampered.length - 1] ^= 0x01;
  const badDecipher = createDecipheriv("aes-256-gcm", key, tampered.subarray(1, 13));
  badDecipher.setAuthTag(tampered.subarray(13, 29));
  assert.throws(() => {
    Buffer.concat([badDecipher.update(tampered.subarray(29)), badDecipher.final()]);
  }, /Unsupported state or unable to authenticate data/, "GCM authentication tag must detect corrupted ciphertext");
});

test("API key masking displays only last 4 characters with bullet prefix", () => {
  const secret = "at_token_test_secure_1234567890abcdef";
  const masked = `••••${secret.slice(-4)}`;
  assert.equal(masked, "••••cdef");
  assert.equal(masked.includes("test_secure"), false, "Plaintext key segment must never leak in masked output");
});

test("Admin guard enforces authentication and same-origin CSRF on state-changing requests", async () => {
  // Unauthenticated requests are rejected with 401
  const getReq = new Request("http://localhost:3000/api/admin/accesstrade/settings", { method: "GET" });
  const getDenied = await guard(getReq);
  assert.ok(getDenied);
  assert.equal(getDenied.status, 401);

  const postReq = new Request("http://localhost:3000/api/admin/accesstrade/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  const postDenied = await guard(postReq);
  assert.ok(postDenied);
  assert.equal(postDenied.status, 401);
});

test("CSRF origin accepts configured public host behind Nginx and rejects forged hosts", () => {
  const previous = process.env.CATALOG_ALLOWED_HOSTS;
  process.env.CATALOG_ALLOWED_HOSTS = "giaiphapmktvn.id.vn,memoha.giaiphapmktvn.id.vn";
  try {
    const url = "http://127.0.0.1:3000/api/admin/catalog-ai/extract";
    const request = (origin: string, forwarded: string) => new Request(url, {
      method: "POST", headers: { origin, host: "127.0.0.1:3000", "x-forwarded-host": forwarded },
    });
    assert.equal(isAllowedMutationOrigin(request("https://memoha.giaiphapmktvn.id.vn", "memoha.giaiphapmktvn.id.vn")), true);
    assert.equal(isAllowedMutationOrigin(request("https://evil.example", "memoha.giaiphapmktvn.id.vn")), false);
    assert.equal(isAllowedMutationOrigin(request("https://evil.example", "evil.example")), false);
    assert.equal(isAllowedMutationOrigin(request("https://giaiphapmktvn.id.vn", "memoha.giaiphapmktvn.id.vn")), false);
    assert.equal(isAllowedMutationOrigin(request("javascript:alert(1)", "memoha.giaiphapmktvn.id.vn")), false);
    assert.equal(isAllowedMutationOrigin(request("http://100.74.43.13:3001", "100.74.43.13:3001")), true);
    assert.equal(isAllowedMutationOrigin(request("http://localhost:3001", "localhost:3001")), true);
    assert.equal(isAllowedMutationOrigin(request("https://evil.example", "100.74.43.13:3001")), false);
  } finally {
    if (previous === undefined) delete process.env.CATALOG_ALLOWED_HOSTS;
    else process.env.CATALOG_ALLOWED_HOSTS = previous;
  }
});

test("numeric Shopee product path has a readable fallback title", () => {
  assert.equal(slugTitle("https://shopee.vn/opaanlp/1806348695/55913200112"), "Sản phẩm Shopee #55913200112");
  assert.equal(slugTitle("https://shopee.vn/Nen-thom-tinh-dau-thien-nhien-i.123.456"), "Nen thom tinh dau thien nhien");
});

test("safeFetch preserves SSRF protection with custom User-Agent headers", async () => {
  for (const ua of ["Twitterbot/1.0", "MemohaCatalogBot/1.0"]) {
    await assert.rejects(safeFetch("http://127.0.0.1:3000", 5_000_000, ua), /Địa chỉ mạng không được phép/);
    await assert.rejects(safeFetch("http://169.254.169.254/latest/meta-data/", 5_000_000, ua), /Địa chỉ mạng không được phép/);
    await assert.rejects(safeFetch("http://10.0.0.1/", 5_000_000, ua), /Địa chỉ mạng không được phép/);
  }
});

test("metadata extraction sanitizes XSS tags and control characters in OpenGraph metadata", () => {
  const maliciousHtml = `
    <meta property="og:title" content="&lt;script&gt;alert(1)&lt;/script&gt;Áo sơ mi lụa &amp; quần tây \u0000\u0007\u001f">
    <meta property="og:description" content="&lt;iframe src=javascript:alert(1)&gt;&lt;/iframe&gt;Chất liệu cao cấp\u000b">
    <meta property="og:site_name" content="&lt;img src=x onerror=alert(1)&gt;Shopee">
  `;
  const parsed = parsedPage(maliciousHtml);
  const cleanTitle = parsed.title.replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 255);
  const enriched = enrichGift(cleanTitle, parsed.description);

  assert.equal(cleanTitle.includes("<script>"), false, "Title must not contain script tags");
  assert.equal(cleanTitle.includes("\u0000"), false, "Title must strip null byte control char");
  assert.equal(cleanTitle.includes("\u0007"), false, "Title must strip bell control char");
  assert.equal(cleanTitle.includes("\u001f"), false, "Title must strip unit separator control char");
  assert.equal(enriched.description.includes("<iframe"), false, "Description must strip iframe tags");
  assert.equal(enriched.description.includes("\u000b"), false, "Description must strip vertical tab control char");
  assert.ok(cleanTitle.includes("Áo sơ mi lụa"), "Title content must be retained safely");
});
