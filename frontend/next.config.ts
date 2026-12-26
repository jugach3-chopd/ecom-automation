import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: "/api/:path*", destination: "http://localhost:8000/api/:path*" },
      { source: "/generated/:path*", destination: "http://localhost:8000/generated/:path*" },
    ];
  },
};

export default nextConfig;
