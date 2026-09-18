import Link from "next/link";
import type { Region, Story, Timeline } from "@/lib/content";
import { PremiumBadge } from "@/components/reader/premium-badge";
import { StoryMeta } from "./story-meta";

interface StoryListProps {
  stories: Story[];
  regions: Region[];
  timeline: Timeline;
}

export function StoryList({ stories, regions, timeline }: StoryListProps) {
  return (
    <ol className="space-y-8">
      {stories.map((story) => (
        <li key={story.id} className="border-b border-border pb-8">
          <StoryMeta story={story} regions={regions} timeline={timeline} />
          <h2 className="mt-1 text-2xl">
            <Link href={`/stories/${story.slug}`} className="hover:text-accent">
              {story.title}
            </Link>
            {story.access === "premium" && <PremiumBadge className="ml-2 align-middle" />}
          </h2>
          <p className="mt-2 leading-relaxed">{story.excerpt}</p>
          <p className="mt-2 text-sm text-muted">{story.readingMinutes} min read</p>
        </li>
      ))}
    </ol>
  );
}
