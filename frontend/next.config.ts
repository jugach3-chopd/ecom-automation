import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Free image generation queues at ~46s per image; the default proxy timeout is 30s.
  experimental: { proxyTimeout: 300_000 },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: "http://localhost:8000/api/:path*" },
      { source: "/generated/:path*", destination: "http://localhost:8000/generated/:path*" },
    ];
  },
};

export default nextConfig;
