import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  redirects: async () => [
    { source: "/photo-credits", destination: "/credits", permanent: true },
    { source: "/my-takes", destination: "/track-record?show=mine", permanent: true },
  ],
};

export default nextConfig;
