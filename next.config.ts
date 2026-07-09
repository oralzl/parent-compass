import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  outputFileTracingRoot: path.join(process.cwd()),
  serverExternalPackages: ["@libsql/client"]
};

export default nextConfig;
