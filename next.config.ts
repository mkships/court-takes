import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  redirects: async () => [{ source: "/photo-credits", destination: "/credits", permanent: true }],
};

export default nextConfig;
