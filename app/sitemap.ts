import type { MetadataRoute } from "next";
import { listStories, listWorldEntries } from "@/lib/content";
import { WORLD_KINDS, worldEntryHref } from "@/lib/content/world";
import { siteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [stories, entries] = await Promise.all([listStories({ sort: "newest" }), listWorldEntries()]);
  const latest = stories[0]?.updatedAt;
  return [
    { url: `${base}/`, lastModified: latest, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/stories`, lastModified: latest, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/map`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/timeline`, lastModified: latest, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/world`, changeFrequency: "weekly", priority: 0.7 },
    ...stories.map((story) => ({
      url: `${base}/stories/${story.slug}`,
      lastModified: story.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...WORLD_KINDS.map(({ path }) => ({ url: `${base}/world/${path}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...entries.map((entry) => ({
      url: `${base}${worldEntryHref(entry)}`,
      lastModified: entry.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}
