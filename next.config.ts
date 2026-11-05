import type { NextConfig } from "next";

const config: NextConfig = {
  distDir: process.env.MEMOHA_NEXT_DIST_DIR ?? ".next",
  logging: { incomingRequests: false },
  output: "standalone",
  devIndicators: false,
  serverExternalPackages: ["mssql", "tedious", "argon2"],
};
export default config;
