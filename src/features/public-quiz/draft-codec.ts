import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
  randomUUID,
} from "node:crypto";
import { SealedDraftPayload, PublicQuizInput } from "./types.ts";
import { TrafficSource } from "../traffic/traffic-source.ts";

const INFO_STRING = "memoha:public-quiz-draft:v1";
const DRAFT_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

function getSecret(): string {
  const envSecret = process.env.BETTER_AUTH_SECRET;
  if (envSecret && envSecret.length >= 32) return envSecret;
  if (process.env.BETTER_AUTH_SECRET_FILE) {
    try {
      const fs = require("node:fs");
      const content = fs.readFileSync(process.env.BETTER_AUTH_SECRET_FILE, "utf8").trim();
      if (content.length >= 32) return content;
    } catch {}
  }
  return "memoha-fallback-secret-at-least-32-chars-long";
}

function deriveKey(): Buffer {
  const secret = getSecret();
  return Buffer.from(
    hkdfSync("sha256", secret, "", INFO_STRING, 32)
  );
}

/**
 * Seals public quiz draft answers into an AES-256-GCM encrypted envelope.
 * Structure: [version: 1 byte (0x01)] [iv: 12 bytes] [tag: 16 bytes] [ciphertext]
 * Formatted as base64url string (<= 4096 chars).
 */
export function sealDraft(input: PublicQuizInput, trafficSource: TrafficSource): { encodedDraft: string; expiresAt: string } {
  const now = Date.now();
  const expiresAtMs = now + DRAFT_TTL_MS;
  const draftId = randomUUID();

  const payload: SealedDraftPayload = {
    v: 1,
    draftId,
    issuedAt: now,
    expiresAt: expiresAtMs,
    answers: {
      ageGroup: input.ageGroup,
      lifestyle: input.lifestyle,
      budgetRange: input.budgetRange,
      nearestOccasion: input.nearestOccasion,
      tabooTags: input.tabooTags || [],
      city: input.city,
      recipient: input.recipient,
      anniversary: input.anniversary,
    },
    trafficSource,
    processingConsent: {
      accepted: input.processingConsentAccepted,
      policyVersion: input.policyVersion,
      acceptedAt: new Date(now).toISOString(),
    },
  };

  const key = deriveKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);

  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  const versionBuf = Buffer.from([0x01]);
  const envelope = Buffer.concat([versionBuf, iv, tag, ciphertext]);
  const encodedDraft = envelope.toString("base64url");

  if (encodedDraft.length > 4096) {
    throw new Error("DRAFT_TOO_LARGE");
  }

  return {
    encodedDraft,
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

/**
 * Unseals and verifies the encrypted quiz draft envelope.
 */
export function unsealDraft(encodedDraft: string): SealedDraftPayload {
  if (!encodedDraft || typeof encodedDraft !== "string" || encodedDraft.length > 4096) {
    throw new Error("INVALID_DRAFT_TOKEN");
  }

  const envelope = Buffer.from(encodedDraft, "base64url");
  if (envelope.length < 1 + 12 + 16 + 2) {
    throw new Error("INVALID_DRAFT_TOKEN");
  }

  const version = envelope[0];
  if (version !== 0x01) {
    throw new Error("UNSUPPORTED_DRAFT_VERSION");
  }

  const iv = envelope.subarray(1, 13);
  const tag = envelope.subarray(13, 29);
  const ciphertext = envelope.subarray(29);

  const key = deriveKey();
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);

  let decrypted: Buffer;
  try {
    decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new Error("DRAFT_TAMPERED");
  }

  let payload: SealedDraftPayload;
  try {
    payload = JSON.parse(decrypted.toString("utf8"));
  } catch {
    throw new Error("INVALID_DRAFT_PAYLOAD");
  }

  if (payload.v !== 1 || !payload.draftId || !payload.expiresAt || !payload.answers) {
    throw new Error("INVALID_DRAFT_SHAPE");
  }

  if (Date.now() > payload.expiresAt) {
    throw new Error("DRAFT_EXPIRED");
  }

  return payload;
}
