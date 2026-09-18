import { formatTimelinePosition } from "@/lib/content/format";
import type { Region, Story, Timeline } from "@/lib/content";

interface StoryListProps {
  stories: Story[];
  regions: Region[];
  timeline: Timeline;
}

export function StoryList({ stories, regions, timeline }: StoryListProps) {
  const regionName = new Map(regions.map((r) => [r.id, r.name]));
  const eraName = new Map(timeline.eras.map((e) => [e.id, e.name]));

  if (stories.length === 0) {
    return <p className="text-muted">No stories yet.</p>;
  }

  return (
    <ol className="space-y-8">
      {stories.map((story) => (
        <li key={story.id} className="border-b border-border pb-8">
          <p className="text-sm text-muted">
            {eraName.get(story.timeline.eraId)} · {formatTimelinePosition(story.timeline, timeline)} ·{" "}
            {regionName.get(story.regionId) ?? story.regionId}
          </p>
          <h2 className="mt-1 text-2xl">
            {story.title}
            {story.access === "premium" && (
              <span className="ml-2 align-middle text-xs uppercase tracking-widest text-accent">Premium</span>
            )}
          </h2>
          <p className="mt-2 leading-relaxed">{story.excerpt}</p>
          <p className="mt-2 text-sm text-muted">{story.readingMinutes} min read</p>
        </li>
      ))}
    </ol>
  );
}
