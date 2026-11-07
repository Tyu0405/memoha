import { createHash, createHmac } from "node:crypto";

export interface AwsCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
  expiration?: number;
}

let cachedCredentials: { creds: AwsCredentials; expiresAt: number } | null = null;

export async function resolveCredentials(): Promise<AwsCredentials> {
  let envKeyId = process.env.AWS_ACCESS_KEY_ID;
  let envSecret = process.env.AWS_SECRET_ACCESS_KEY;

  if (!envKeyId && process.env.AWS_ACCESS_KEY_ID_FILE) {
    try {
      const { readFileSync } = await import("node:fs");
      envKeyId = readFileSync(process.env.AWS_ACCESS_KEY_ID_FILE, "utf8").trim();
    } catch {
      // ignore unreadable secret file
    }
  }

  if (!envSecret && process.env.AWS_SECRET_ACCESS_KEY_FILE) {
    try {
      const { readFileSync } = await import("node:fs");
      envSecret = readFileSync(process.env.AWS_SECRET_ACCESS_KEY_FILE, "utf8").trim();
    } catch {
      // ignore unreadable secret file
    }
  }

  if (envKeyId && envSecret) {
    return {
      accessKeyId: envKeyId.trim(),
      secretAccessKey: envSecret.trim(),
      sessionToken: process.env.AWS_SESSION_TOKEN?.trim(),
    };
  }

  if (cachedCredentials && Date.now() < cachedCredentials.expiresAt) {
    return cachedCredentials.creds;
  }

  try {
    const tokenRes = await fetch("http://169.254.169.254/latest/api/token", {
      method: "PUT",
      headers: { "X-aws-ec2-metadata-token-ttl-seconds": "21600" },
      signal: AbortSignal.timeout(1500),
    });
    if (!tokenRes.ok) throw new Error("IMDSv2 token request returned " + tokenRes.status);
    const token = await tokenRes.text();

    const roleRes = await fetch("http://169.254.169.254/latest/meta-data/iam/security-credentials/", {
      headers: { "X-aws-ec2-metadata-token": token },
      signal: AbortSignal.timeout(1500),
    });
    if (!roleRes.ok) throw new Error("IMDSv2 role request returned " + roleRes.status);
    const roleText = (await roleRes.text()).trim();
    const roleName = roleText.split(/\\r?\\n/)[0]?.trim();
    if (!roleName) throw new Error("No IAM role attached to EC2 instance");

    const credsRes = await fetch(`http://169.254.169.254/latest/meta-data/iam/security-credentials/${encodeURIComponent(roleName)}`, {
      headers: { "X-aws-ec2-metadata-token": token },
      signal: AbortSignal.timeout(1500),
    });
    if (!credsRes.ok) throw new Error("IMDSv2 creds request returned " + credsRes.status);
    const data = (await credsRes.json()) as {
      AccessKeyId: string;
      SecretAccessKey: string;
      Token?: string;
      Expiration?: string;
    };
    const expiresAt = data.Expiration ? new Date(data.Expiration).getTime() - 5 * 60 * 1000 : Date.now() + 3600 * 1000;
    const creds: AwsCredentials = {
      accessKeyId: data.AccessKeyId,
      secretAccessKey: data.SecretAccessKey,
      sessionToken: data.Token,
    };
    cachedCredentials = { creds, expiresAt };
    return creds;
  } catch (err: any) {
    throw new Error(`AWS credentials not found in environment or EC2 instance profile: ${err?.message || err}`);
  }
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function canonicalUri(pathStr: string): string {
  if (!pathStr || pathStr === "/") return "/";
  const clean = pathStr.replace(/^\/+/, "");
  return "/" + clean.split("/").map(encodeRfc3986).join("/");
}

function canonicalQuery(queryParams?: Record<string, string | undefined>): string {
  if (!queryParams) return "";
  const keys = Object.keys(queryParams).filter(k => queryParams[k] !== undefined).sort();
  return keys
    .map(k => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k]!)}`)
    .join("&");
}

export interface S3RequestOptions {
  method: "GET" | "PUT" | "DELETE" | "HEAD";
  path: string;
  queryParams?: Record<string, string | undefined>;
  headers?: Record<string, string>;
  body?: Buffer;
}

export async function signAndFetchS3(opts: S3RequestOptions): Promise<Response> {
  const bucket = process.env.AWS_S3_BUCKET?.trim();
  if (!bucket) throw new Error("AWS_S3_BUCKET is not set");
  const region = process.env.AWS_REGION?.trim() || "ap-southeast-2";
  const host = `${bucket}.s3.${region}.amazonaws.com`;
  const creds = await resolveCredentials();

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);

  const payload = opts.body || Buffer.alloc(0);
  const payloadHash = sha256Hex(payload);

  const rawHeaders: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    ...(opts.headers || {}),
  };
  if (creds.sessionToken) {
    rawHeaders["x-amz-security-token"] = creds.sessionToken;
  }

  const normalizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawHeaders)) {
    normalizedHeaders[k.toLowerCase()] = v.trim();
  }

  const sortedKeys = Object.keys(normalizedHeaders).sort();
  const canonicalHeaders = sortedKeys.map(k => `${k}:${normalizedHeaders[k]}\n`).join("");
  const signedHeaders = sortedKeys.join(";");

  const uri = canonicalUri(opts.path);
  const queryStr = canonicalQuery(opts.queryParams);

  const canonicalRequest = [
    opts.method,
    uri,
    queryStr,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${creds.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = hmac(kSigning, stringToSign).toString("hex");

  const authHeader = `AWS4-HMAC-SHA256 Credential=${creds.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const url = `https://${host}${uri}${queryStr ? `?${queryStr}` : ""}`;
  const fetchHeaders: Record<string, string> = {
    ...normalizedHeaders,
    authorization: authHeader,
  };

  return await fetch(url, {
    method: opts.method,
    headers: fetchHeaders,
    body: opts.method === "PUT" ? new Uint8Array(payload) : undefined,
  });
}

export async function s3PutObject(key: string, bytes: Buffer, contentType: string): Promise<void> {
  const res = await signAndFetchS3({
    method: "PUT",
    path: key,
    headers: { "content-type": contentType },
    body: bytes,
  });
  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    throw new Error(`S3 PUT "${key}" failed (${res.status}): ${errorText}`);
  }
}

export async function s3GetObject(key: string): Promise<Buffer | null> {
  const res = await signAndFetchS3({
    method: "GET",
    path: key,
  });
  if (res.status === 404 || res.status === 403) {
    return null;
  }
  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    throw new Error(`S3 GET "${key}" failed (${res.status}): ${errorText}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

export async function s3DeleteObject(key: string): Promise<void> {
  const res = await signAndFetchS3({
    method: "DELETE",
    path: key,
  });
  if (!res.ok && res.status !== 404) {
    const errorText = await res.text().catch(() => "");
    throw new Error(`S3 DELETE "${key}" failed (${res.status}): ${errorText}`);
  }
}

export async function s3ListPrefix(prefix: string): Promise<string[]> {
  const keys: string[] = [];
  let continuationToken: string | undefined = undefined;

  do {
    const queryParams: Record<string, string | undefined> = {
      "list-type": "2",
      prefix,
    };
    if (continuationToken) {
      queryParams["continuation-token"] = continuationToken;
    }
    const res = await signAndFetchS3({
      method: "GET",
      path: "",
      queryParams,
    });
    if (!res.ok) {
      if (res.status === 404) break;
      const errorText = await res.text().catch(() => "");
      throw new Error(`S3 list prefix "${prefix}" failed (${res.status}): ${errorText}`);
    }
    const xml = await res.text();
    const keyMatches = xml.matchAll(/<Key>([^<]+)<\/Key>/g);
    for (const match of keyMatches) {
      keys.push(match[1]);
    }
    const isTruncated = /<IsTruncated>true<\/IsTruncated>/i.test(xml);
    const tokenMatch = xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/i);
    continuationToken = isTruncated && tokenMatch ? tokenMatch[1] : undefined;
  } while (continuationToken);

  return keys;
}

export async function s3DeletePrefix(prefix: string): Promise<void> {
  const keys = await s3ListPrefix(prefix);
  for (const key of keys) {
    await s3DeleteObject(key);
  }
}
