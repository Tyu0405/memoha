import type { NextConfig } from "next";

const config: NextConfig = {
  logging: { incomingRequests: false },
  serverExternalPackages: ["mssql", "tedious", "argon2"],
};
export default config;
