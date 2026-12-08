import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Single-container Cloud Run target: Next.js self-hosts from .next/standalone.
  output: "standalone",
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
