import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";

const compose = JSON.parse(execFileSync("docker", [
  "compose", "-f", "compose.prod.yml", "config", "--format", "json",
], {
  encoding: "utf8",
  env: {
    ...process.env,
    COMPOSE_DISABLE_ENV_FILE: "1",
    SQLSERVER_IMAGE: "mcr.microsoft.com/mssql/server:2022-latest",
    MEMOHA_IMAGE: `registry.example.test/memoha@sha256:${"a".repeat(64)}`,
    DATA_DIR: "./scratch/compose-test-data",
    SECRETS_DIR: "./scratch/compose-test-secrets",
    DOMAIN: "memoha.example.test",
    SMTP_HOST: "mail.example.test",
    SMTP_FROM: "Memoha QA <noreply@example.test>",
    CATALOG_ALLOWED_HOSTS: "catalog.example.test",
  },
}));
const { validateCompose } = await import("../../scripts/check-compose.mjs");

test("production publishes only TLS proxy ports and keeps SQL and app services private", () => {
  assert.deepEqual(compose.services.proxy.ports.map((port: { published: string }) => port.published).sort(), ["443", "80"]);
  assert.equal(compose.services.db.ports, undefined);
  assert.equal(compose.services.web.environment.PUBLIC_SIGNUP_ENABLED, "false");
  for (const name of ["web", "worker", "db"]) {
    assert.ok(compose.services[name].networks.private !== undefined, `${name} must join private network`);
    assert.equal(compose.services[name].platform, "linux/amd64");
  }
  assert.equal(compose.services.proxy.platform, "linux/amd64");
  assert.deepEqual(validateCompose(compose), []);
  const unsafe = structuredClone(compose);
  unsafe.services.db.ports = [{ published: "1433" }];
  assert.ok(validateCompose(unsafe).some((error: string) => /database port/i.test(error)));
  const mixedImages = structuredClone(compose);
  mixedImages.services.worker.image = "registry.example.com/memoha@sha256:" + "a".repeat(64);
  assert.ok(validateCompose(mixedImages).some((error: string) => /same immutable image digest/i.test(error)));
});

test("web and worker share the persistent upload root", () => {
  for (const name of ["web", "worker"]) {
    const uploads = compose.services[name].volumes.find((volume: { target: string }) => volume.target === "/app/uploads");
    assert.ok(uploads, `${name} must mount /app/uploads`);
    assert.equal(uploads.type, "volume");
    assert.equal(uploads.source, "uploads-data");
  }
  assert.ok(compose.volumes["uploads-data"], "uploads-data must be a declared persistent volume");
});

test("production credentials come from secret files, not plain service environment", () => {
  const secretNames = /PASSWORD|SECRET|TOKEN|DATABASE_URL|SMTP_URL|GOOGLE_CLIENT/i;
  for (const [serviceName, service] of Object.entries<any>(compose.services)) {
    for (const key of Object.keys(service.environment || {})) {
      if (secretNames.test(key)) {
        assert.match(key, /_FILE$/, `${serviceName}.${key} must point to a mounted file`);
        assert.match(service.environment[key], /^\/run\/secrets\//, `${serviceName}.${key} must reference a Docker secret`);
      }
    }
  }
  for (const secret of ["mssql_sa_password", "migration_database_url", "auth_database_url", "crm_database_url", "worker_database_url", "better_auth_secret", "smtp_password"]) {
    assert.ok(compose.secrets[secret], `${secret} must be declared as a Docker secret`);
  }
});

test("health endpoint reports only safe liveness data", async () => {
  const { GET } = await import("../../src/app/api/health/route.ts");
  const response = await GET();
  assert.ok([200, 503].includes(response.status));
  const body = await response.json();
  assert.deepEqual(Object.keys(body).sort(), ["status"]);
  assert.match(JSON.stringify(body), /^(\{"status":"(ok|degraded)"\})$/);
});
