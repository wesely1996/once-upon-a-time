import Link from "next/link";
import { StoryList } from "@/components/library/story-list";
import { getRegions, getTimeline, listStories } from "@/lib/content";
import { siteConfig } from "@/lib/site";

export default async function HomePage() {
  const [stories, regions, timeline] = await Promise.all([
    listStories({ sort: "chronological" }),
    getRegions(),
    getTimeline(),
  ]);

  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <header className="mb-12">
        <p className="text-sm uppercase tracking-[0.2em] text-muted">{siteConfig.name}</p>
        <h1 className="mt-2 text-4xl">Tales of {siteConfig.world}</h1>
        <p className="mt-3 text-muted">{siteConfig.description}</p>
      </header>
      <StoryList stories={stories} regions={regions} timeline={timeline} />
      <Link href="/stories" className="mt-10 inline-block text-accent underline underline-offset-4">
        Browse the library by region and era →
      </Link>
    </main>
  );
}
