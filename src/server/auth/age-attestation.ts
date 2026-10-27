import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

const TTL_MS = 10 * 60 * 1000; // 10 minutes

function secret(): string {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("BETTER_AUTH_SECRET must be at least 32 characters");
  return s;
}

export function issueAgeAttestation(isAtLeast16: boolean): string | null {
  if (!isAtLeast16) return null;
  const ts = Date.now().toString();
  const nonce = randomUUID();
  const data = `${ts}:${nonce}`;
  const sig = createHmac("sha256", secret()).update(data).digest("hex");
  return `${data}:${sig}`;
}

export function verifyAgeAttestation(value: string | undefined | null): boolean {
  if (!value || typeof value !== "string") return false;
  const parts = value.split(":");
  if (parts.length !== 3) return false;
  const [tsStr, nonce, sig] = parts;
  const ts = Number(tsStr);
  if (!Number.isFinite(ts)) return false;
  const now = Date.now();
  if (now - ts < -60000 || now - ts > TTL_MS) return false;

  const expectedSig = createHmac("sha256", secret()).update(`${tsStr}:${nonce}`).digest("hex");
  if (sig.length !== expectedSig.length) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));
}
