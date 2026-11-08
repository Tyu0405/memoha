import sql from "mssql";

export function databaseConfig(databaseUrl: string): sql.config {
  const url = new URL(databaseUrl);
  if (url.protocol !== "mssql:" || !url.username || !url.password || !url.pathname.slice(1)) {
    throw new Error("Expected an mssql URL with login, password and database");
  }
  return {
    server: url.hostname,
    port: Number(url.port || 1433),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    options: { encrypt: true, trustServerCertificate: url.searchParams.get("trustServerCertificate") === "true" },
  };
}

function applicationConfigs() {
  if (!process.env.AUTH_DATABASE_URL || !process.env.CRM_DATABASE_URL) {
    throw new Error("Set separate AUTH_DATABASE_URL and CRM_DATABASE_URL");
  }
  const auth = databaseConfig(process.env.AUTH_DATABASE_URL);
  const crm = databaseConfig(process.env.CRM_DATABASE_URL);
  if (auth.user!.toLowerCase() === crm.user!.toLowerCase() || [auth, crm].some((config) => config.user!.toLowerCase() === "sa")) {
    throw new Error("Auth and CRM require distinct non-SA logins");
  }
  return { auth, crm };
}

function workerConfig() {
  if (!process.env.WORKER_DATABASE_URL) throw new Error("Set WORKER_DATABASE_URL for the reminder worker");
  const worker = databaseConfig(process.env.WORKER_DATABASE_URL);
  if (process.env.AUTH_DATABASE_URL && process.env.CRM_DATABASE_URL) {
    const { auth, crm } = applicationConfigs();
    if ([auth, crm].some((config) => config.user!.toLowerCase() === worker.user!.toLowerCase()) || worker.user!.toLowerCase() === "sa") {
      throw new Error("Worker requires a distinct non-SA login");
    }
  } else if (worker.user!.toLowerCase() === "sa") {
    throw new Error("Worker requires a distinct non-SA login");
  }
  return worker;
}

export function createAuthPool(): sql.ConnectionPool {
  return new sql.ConnectionPool(applicationConfigs().auth);
}

export function createCrmPool(): sql.ConnectionPool {
  // shortcut: one pool per transaction costs a login/TLS handshake; replace only after tested safe discard support.
  return new sql.ConnectionPool({ ...applicationConfigs().crm, pool: { min: 0, max: 1 } });
}

export function createWorkerPool(): sql.ConnectionPool {
  return new sql.ConnectionPool({ ...workerConfig(), pool: { min: 0, max: 1 } });
}

export function createCatalogPool(): sql.ConnectionPool {
  if (!process.env.CATALOG_DATABASE_URL) throw new Error("Set CATALOG_DATABASE_URL for the catalog admin");
  const catalog = databaseConfig(process.env.CATALOG_DATABASE_URL);
  const { auth, crm } = applicationConfigs();
  const worker = process.env.WORKER_DATABASE_URL ? workerConfig() : null;
  const others = worker ? [auth, crm, worker] : [auth, crm];
  if (others.some(config => config.user!.toLowerCase() === catalog.user!.toLowerCase()) || catalog.user!.toLowerCase() === "sa") {
    throw new Error("Catalog requires a distinct non-SA login");
  }
  return new sql.ConnectionPool({ ...catalog, pool: { min: 0, max: 1 } });
}
