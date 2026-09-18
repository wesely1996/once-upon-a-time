import Link from "next/link";
import { formatTimelinePosition } from "@/lib/content/format";
import type { Region, Story, Timeline } from "@/lib/content";

interface StoryMetaProps {
  story: Story;
  regions: Region[];
  timeline: Timeline;
  /** Link the era and region to filtered library views. */
  linked?: boolean;
}

/** "The Age of Crowns · Autumn, 1247 AS · Varrow" */
export function StoryMeta({ story, regions, timeline, linked = false }: StoryMetaProps) {
  const era = timeline.eras.find((e) => e.id === story.timeline.eraId);
  const region = regions.find((r) => r.id === story.regionId);

  return (
    <p className="text-sm text-muted">
      {era && (linked ? <Link href={`/stories?era=${era.id}`} className="hover:text-accent">{era.name}</Link> : era.name)}
      {" · "}
      {formatTimelinePosition(story.timeline, timeline)}
      {region && " · "}
      {region &&
        (linked ? (
          <Link href={`/stories?region=${region.id}`} className="hover:text-accent">
            {region.name}
          </Link>
        ) : (
          region.name
        ))}
    </p>
  );
}
