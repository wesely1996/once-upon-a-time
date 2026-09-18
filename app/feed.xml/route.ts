import { getRegions, listStories } from "@/lib/content";
import { siteConfig, siteUrl } from "@/lib/site";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** RSS feed of the newest tales. Prerendered from the cached content, like the pages. */
export async function GET() {
  const base = siteUrl();
  const [stories, regions] = await Promise.all([listStories({ sort: "newest" }), getRegions()]);
  const regionName = new Map(regions.map((r) => [r.id, r.name]));

  const items = stories.slice(0, 30).map((story) => {
    const link = `${base}/stories/${story.slug}`;
    const premium = story.access === "premium" ? " (Premium)" : "";
    return `    <item>
      <title>${escape(story.title + premium)}</title>
      <link>${link}</link>
      <guid isPermaLink="false">${story.id}</guid>
      <pubDate>${new Date(story.publishedAt ?? story.createdAt).toUTCString()}</pubDate>
      <category>${escape(regionName.get(story.regionId) ?? story.regionId)}</category>
      <description>${escape(story.subtitle ? `${story.subtitle} ${story.excerpt}` : story.excerpt)}</description>
    </item>`;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escape(`${siteConfig.name}: tales of ${siteConfig.world}`)}</title>
    <link>${base}/</link>
    <description>${escape(siteConfig.description)}</description>
    <language>en</language>
    <atom:link href="${base}/feed.xml" rel="self" type="application/rss+xml" />
${items.join("\n")}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
