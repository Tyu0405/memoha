import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const POLICY_VERSION = "2026-11-v1";
export const TTL_MS = 10 * 60 * 1000; // 10 minutes

export interface SignupAttestation {
  v: 2;
  age16: true;
  terms: true;
  privacy: true;
  policyVersion: "2026-11-v1";
  issuedAt: number;
  expiresAt: number;
  nonce: string;
}

export interface IssueAgeAttestationInput {
  isAtLeast16?: boolean;
  termsAccepted?: boolean;
  privacyAccepted?: boolean;
  policyVersion?: string;
}

function secret(): string {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("BETTER_AUTH_SECRET must be at least 32 characters");
  return s;
}

export function issueAgeAttestation(
  input: boolean | IssueAgeAttestationInput
): string | null {
  if (typeof input === "boolean") {
    // SA spec: issueAgeAttestation(false) returns null.
    // v1 tokens (issueAgeAttestation(true)) only verified age and cannot grant legal consent.
    return null;
  }

  if (
    !input ||
    input.isAtLeast16 !== true ||
    input.termsAccepted !== true ||
    input.privacyAccepted !== true
  ) {
    return null;
  }

  if (input.policyVersion !== undefined && input.policyVersion !== POLICY_VERSION) {
    return null;
  }

  const now = Date.now();
  const payload: SignupAttestation = {
    v: 2,
    age16: true,
    terms: true,
    privacy: true,
    policyVersion: POLICY_VERSION,
    issuedAt: now,
    expiresAt: now + TTL_MS,
    nonce: randomUUID(),
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const hmacInput = `memoha:signup-consent:v2:${encodedPayload}`;
  const sig = createHmac("sha256", secret()).update(hmacInput).digest("hex");
  return `${encodedPayload}.${sig}`;
}

export function readSignupAttestation(
  value: string | undefined | null
): SignupAttestation | null {
  if (!value || typeof value !== "string" || value.length > 2048) return null;
  const dotIndex = value.indexOf(".");
  if (dotIndex === -1) return null;
  const encodedPayload = value.slice(0, dotIndex);
  const sig = value.slice(dotIndex + 1);

  if (!encodedPayload || !/^[0-9a-f]{64}$/i.test(sig)) return null;

  const expectedSig = createHmac("sha256", secret())
    .update(`memoha:signup-consent:v2:${encodedPayload}`)
    .digest("hex");

  if (sig.length !== expectedSig.length) return null;
  if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;

  let payload: SignupAttestation;
  try {
    payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (
    !payload ||
    payload.v !== 2 ||
    payload.age16 !== true ||
    payload.terms !== true ||
    payload.privacy !== true ||
    payload.policyVersion !== POLICY_VERSION ||
    typeof payload.issuedAt !== "number" ||
    typeof payload.expiresAt !== "number" ||
    typeof payload.nonce !== "string" ||
    !payload.nonce
  ) {
    return null;
  }

  const now = Date.now();
  if (now - payload.issuedAt < -60000) return null;
  if (now > payload.expiresAt) return null;
  if (payload.expiresAt !== payload.issuedAt + TTL_MS) return null;

  return payload;
}

export function verifyAgeAttestation(value: string | undefined | null): boolean {
  return readSignupAttestation(value) !== null;
}
