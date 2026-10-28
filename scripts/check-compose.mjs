export function validateCompose(config) {
  const errors = [];
  const services = config?.services || {};
  const ports = (services.proxy?.ports || []).map(port => String(port.published)).sort();
  if (ports.join(",") !== "443,80") errors.push("only proxy ports 80 and 443 may be published");
  if (services.db?.ports) errors.push("database port must not be published");
  for (const name of ["db", "web", "worker", "migrate"]) {
    if (!Object.hasOwn(services[name]?.networks || {}, "private")) errors.push(`${name} must join the private network`);
  }
  for (const [name, service] of Object.entries(services)) {
    if (service.platform !== "linux/amd64") errors.push(`${name} must target linux/amd64`);
    for (const [key, value] of Object.entries(service.environment || {})) {
      if (/PASSWORD|SECRET|TOKEN|DATABASE_URL|GOOGLE_CLIENT/i.test(key) && (!key.endsWith("_FILE") || !String(value).startsWith("/run/secrets/"))) {
        errors.push(`${name}.${key} must use a mounted secret file`);
      }
    }
  }
  return errors;
}

if (process.argv[1] && process.argv[1].endsWith("check-compose.mjs")) {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  try {
    const errors = validateCompose(JSON.parse(input));
    if (errors.length) { console.error(errors.join("\n")); process.exitCode = 1; }
    else console.log("Production Compose security checks passed");
  } catch {
    console.error("Expected docker compose config JSON on stdin");
    process.exitCode = 2;
  }
}
