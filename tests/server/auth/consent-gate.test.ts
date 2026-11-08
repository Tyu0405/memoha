import assert from "node:assert/strict";
import { test } from "node:test";
import {
  issueAgeAttestation,
  readSignupAttestation,
  verifyAgeAttestation,
  POLICY_VERSION,
} from "../../../src/server/auth/age-attestation.ts";
import { POST as agePost } from "../../../src/app/api/onboarding/age/route.ts";

process.env.BETTER_AUTH_SECRET = process.env.BETTER_AUTH_SECRET || "test-secret-at-least-32-chars-long-123456";

test("POST /api/onboarding/age rejects missing, non-true, or malformed input", async () => {
  // Empty / null body
  const emptyRes = await agePost(new Request("http://localhost:3001/api/onboarding/age", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  }));
  assert.equal(emptyRes.status, 400);
  const emptyJson = await emptyRes.json();
  assert.match(emptyJson.message, /16 tuổi/i);

  // isAtLeast16 false
  const underAgeRes = await agePost(new Request("http://localhost:3001/api/onboarding/age", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ isAtLeast16: false, termsAccepted: true, privacyAccepted: true }),
  }));
  assert.equal(underAgeRes.status, 400);

  // termsAccepted false
  const noTermsRes = await agePost(new Request("http://localhost:3001/api/onboarding/age", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ isAtLeast16: true, termsAccepted: false, privacyAccepted: true }),
  }));
  assert.equal(noTermsRes.status, 400);

  // privacyAccepted false
  const noPrivacyRes = await agePost(new Request("http://localhost:3001/api/onboarding/age", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ isAtLeast16: true, termsAccepted: true, privacyAccepted: false }),
  }));
  assert.equal(noPrivacyRes.status, 400);

  // String "true" instead of boolean true
  const stringBoolRes = await agePost(new Request("http://localhost:3001/api/onboarding/age", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ isAtLeast16: "true", termsAccepted: true, privacyAccepted: true }),
  }));
  assert.equal(stringBoolRes.status, 400);

  // Invalid policy version
  const badPolicyRes = await agePost(new Request("http://localhost:3001/api/onboarding/age", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ isAtLeast16: true, termsAccepted: true, privacyAccepted: true, policyVersion: "2020-01-v1" }),
  }));
  assert.equal(badPolicyRes.status, 400);
});

test("POST /api/onboarding/age succeeds with valid 3 checkboxes and sets cookie", async () => {
  const res = await agePost(new Request("http://localhost:3001/api/onboarding/age", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ isAtLeast16: true, termsAccepted: true, privacyAccepted: true, policyVersion: POLICY_VERSION }),
  }));

  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.token);
  assert.equal(data.policyVersion, POLICY_VERSION);
  assert.match(data.message, /thành công/i);

  // Verify cookie set
  const cookieHeader = res.headers.get("set-cookie");
  assert.ok(cookieHeader);
  assert.match(cookieHeader, /memoha_age_attestation=/);
  assert.match(cookieHeader, /HttpOnly/i);

  // Verify HMAC v2 token claims
  const claims = readSignupAttestation(data.token);
  assert.ok(claims);
  assert.equal(claims.v, 2);
  assert.equal(claims.age16, true);
  assert.equal(claims.terms, true);
  assert.equal(claims.privacy, true);
  assert.equal(claims.policyVersion, POLICY_VERSION);
  assert.equal(verifyAgeAttestation(data.token), true);
});

test("HMAC v2 strictly rejects v1 legacy token formats and tampered payloads", () => {
  assert.equal(verifyAgeAttestation("1730000000000:nonce:signature"), false);
  assert.equal(verifyAgeAttestation("random-opaque-string"), false);
  assert.equal(verifyAgeAttestation(null), false);
  assert.equal(verifyAgeAttestation(""), false);

  const validToken = issueAgeAttestation({ isAtLeast16: true, termsAccepted: true, privacyAccepted: true })!;
  assert.ok(validToken);
  assert.equal(verifyAgeAttestation(validToken), true);

  // Tamper signature
  const [payload, sig] = validToken.split(".");
  const badSig = sig.slice(0, -2) + "00";
  assert.equal(verifyAgeAttestation(`${payload}.${badSig}`), false);
});
