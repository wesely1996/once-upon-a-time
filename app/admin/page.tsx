import Link from "next/link";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { StatusLabel } from "@/components/admin/status-label";
import { AccessBadge } from "@/components/reader/access-badge";
import { canEditStory } from "@/lib/auth/policy";
import { getViewer, getWriterOrRedirect } from "@/lib/auth/viewer";
import { getDeskContent } from "@/lib/content/backend";
import { splitYear } from "@/lib/content/format";

export const instant = false;

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function AdminHome() {
  const writer = await getWriterOrRedirect("/admin");
  if (!writer) return <NotAWriter />;
  const viewer = await getViewer();
  const isAdmin = writer.role === "admin";

  const desk = getDeskContent();
  const [all, regions, timeline] = await Promise.all([
    desk.stories.list({ status: "any", sort: "newest" }),
    desk.world.getRegions(),
    desk.world.getTimeline(),
  ]);
  // Writers see (and edit) their own stories; admins see every story and who wrote it.
  const stories = all.filter((story) => canEditStory(story, viewer));
  const regionName = new Map(regions.map((r) => [r.id, r.name]));
  const counts = { draft: 0, published: 0, archived: 0 };
  for (const story of stories) counts[story.status] += 1;

  return (
    <div>
      <h1 className="font-display text-3xl font-medium">{isAdmin ? "Stories" : "Your stories"}</h1>
      <p className="mt-2 text-muted">
        {counts.published} published, {counts.draft} {counts.draft === 1 ? "draft" : "drafts"}
        {counts.archived > 0 && `, ${counts.archived} archived`}.
      </p>

      {stories.length === 0 ? (
        <p className="mt-10">
          {isAdmin ? "No stories yet." : "You haven’t written a story yet."}{" "}
          <Link href="/admin/stories/new" className="text-accent underline underline-offset-4">
            Write the first one
          </Link>
          .
        </p>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[42rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-rule text-sm text-muted">
                <th scope="col" className="py-2 pr-4 font-normal">Title</th>
                <th scope="col" className="py-2 pr-4 font-normal">Status</th>
                {isAdmin && <th scope="col" className="py-2 pr-4 font-normal">Written by</th>}
                <th scope="col" className="py-2 pr-4 font-normal">Set in</th>
                <th scope="col" className="py-2 pr-4 font-normal">Last saved</th>
                <th scope="col" className="py-2 font-normal"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {stories.map((story) => {
                const year = splitYear(story.timeline.year, timeline);
                return (
                  <tr key={story.id} className="border-b border-rule align-baseline">
                    <td className="py-3 pr-4">
                      <Link href={`/admin/stories/${story.id}/edit`} className="font-display text-lg hover:text-accent">
                        {story.title}
                      </Link>
                      <AccessBadge access={story.access} className="ml-2 text-sm" />
                    </td>
                    <td className="py-3 pr-4">
                      <StatusLabel status={story.status} />
                    </td>
                    {isAdmin && (
                      <td className="py-3 pr-4 text-sm">
                        {story.authorName ?? <span className="text-muted italic">No author yet</span>}
                      </td>
                    )}
                    <td className="py-3 pr-4 text-sm text-muted">
                      <span className="years">
                        {year.value} {year.suffix}
                      </span>
                      , {regionName.get(story.regionId) ?? story.regionId}
                    </td>
                    <td className="py-3 pr-4 text-sm text-muted">{dateFormat.format(new Date(story.updatedAt))}</td>
                    <td className="py-3 text-right text-sm whitespace-nowrap">
                      <Link href={`/admin/stories/${story.id}/edit`} className="text-accent hover:underline">
                        Edit
                      </Link>
                      <Link href={`/admin/stories/${story.id}/preview`} className="ml-4 text-muted hover:text-accent">
                        Preview
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
