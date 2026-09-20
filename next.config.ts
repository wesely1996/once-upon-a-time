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
  // Uploads (covers, portraits) live in Vercel Blob; a portrait may also be the
  // picture the person already has at Google or GitHub.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/covers/**" },
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/portraits/**" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
    ],
  },
};

export default nextConfig;
