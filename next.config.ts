import type { NextConfig } from "next";

const config: NextConfig = {
  logging: { incomingRequests: false },
  output: "standalone",
  serverExternalPackages: ["mssql", "tedious", "argon2"],
};
export default config;
