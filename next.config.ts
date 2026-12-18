import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep screenshots and demos clean; real compile/runtime errors still surface.
  devIndicators: false,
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
