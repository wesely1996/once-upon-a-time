import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cached, tag-revalidated content reads + static shells with streamed
  // dynamic holes (used for premium gating later). See lib/content/index.ts.
  cacheComponents: true,
  typedRoutes: true,
  // Content is read from disk at runtime (world data, and the stories that fill
  // an empty database); make sure the serverless bundle ships it.
  outputFileTracingIncludes: {
    "/*": ["./data/**/*", "./content/**/*"],
  },
  // Cover images uploaded from the writer's desk live in Vercel Blob.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/covers/**" }],
  },
};

export default nextConfig;
