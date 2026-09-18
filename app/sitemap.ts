import type { MetadataRoute } from "next";
import { listStories } from "@/lib/content";
import { siteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const stories = await listStories({ sort: "newest" });
  const latest = stories[0]?.updatedAt;
  return [
    { url: `${base}/`, lastModified: latest, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/stories`, lastModified: latest, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/map`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/timeline`, lastModified: latest, changeFrequency: "monthly", priority: 0.6 },
    ...stories.map((story) => ({
      url: `${base}/stories/${story.slug}`,
      lastModified: story.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
