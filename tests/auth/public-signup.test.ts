import assert from "node:assert/strict";
import { test } from "node:test";
import { isPublicSignupEnabled } from "../../src/server/auth/public-signup.ts";
import { getAuth } from "../../src/server/auth/auth.ts";

test("public signup is closed in production until explicitly enabled", () => {
  assert.equal(isPublicSignupEnabled({ NODE_ENV: "production" }), false);
  assert.equal(isPublicSignupEnabled({ NODE_ENV: "production", PUBLIC_SIGNUP_ENABLED: "true" }), true);
  assert.equal(isPublicSignupEnabled({ NODE_ENV: "development" }), true);
});

test("direct Better Auth signup API is denied when production signup is closed", async () => {
  const env = process.env as Record<string, string | undefined>;
  const original = { nodeEnv: env.NODE_ENV, url: env.BETTER_AUTH_URL, secret: env.BETTER_AUTH_SECRET, enabled: env.PUBLIC_SIGNUP_ENABLED };
  env.NODE_ENV = "production";
  env.BETTER_AUTH_URL = "https://memoha.example.test";
  env.BETTER_AUTH_SECRET = "local-auth-test-secret-at-least-32-characters";
  delete env.PUBLIC_SIGNUP_ENABLED;
  try {
    const response = await getAuth().handler(new Request("https://memoha.example.test/api/auth/sign-up/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://memoha.example.test" },
      body: JSON.stringify({ name: "Test", email: "test@example.test", password: "password6" }),
    }));
    assert.equal(response.status, 403);
  } finally {
    if (original.nodeEnv === undefined) delete env.NODE_ENV; else env.NODE_ENV = original.nodeEnv;
    if (original.url === undefined) delete env.BETTER_AUTH_URL; else env.BETTER_AUTH_URL = original.url;
    if (original.secret === undefined) delete env.BETTER_AUTH_SECRET; else env.BETTER_AUTH_SECRET = original.secret;
    if (original.enabled === undefined) delete env.PUBLIC_SIGNUP_ENABLED; else env.PUBLIC_SIGNUP_ENABLED = original.enabled;
  }
});
