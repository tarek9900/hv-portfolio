import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/index.html",
        destination: "/",
        permanent: false
      },
      {
        source: "/portfolio.html",
        destination: "/portfolio",
        permanent: false
      }
    ];
  },
  images: {
    deviceSizes: [400, 800, 1600],
    imageSizes: [],
    formats: ["image/webp"],
    minimumCacheTTL: 86400,
    remotePatterns: []
  }
};

export default nextConfig;
