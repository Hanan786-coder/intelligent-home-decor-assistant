import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The shared packages ship TypeScript source.
  transpilePackages: ["@decor/scene", "@decor/render3d", "@decor/cloud"],
};

export default nextConfig;
