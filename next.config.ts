import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cached, tag-revalidated content reads + static shells with streamed
  // dynamic holes (used for premium gating later). See lib/content/index.ts.
  cacheComponents: true,
  typedRoutes: true,
  // Content is read from disk at runtime on revalidation; make sure the
  // serverless bundle ships it.
  outputFileTracingIncludes: {
    "/*": ["./data/**/*", "./content/**/*"],
  },
};

export default nextConfig;
