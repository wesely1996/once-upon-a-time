import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { NotYourStory } from "@/components/admin/not-your-story";
import { WorldEntryForm } from "@/components/admin/world-entry-form";
import { canEditStory } from "@/lib/auth/policy";
import { getViewer, getWriterOrRedirect } from "@/lib/auth/viewer";
import { getDeskContent } from "@/lib/content/backend";

export const metadata: Metadata = { title: "Edit entry" };
export const instant = false;

const SAVED: Record<string, string> = { created: "Entry created.", updated: "Changes saved." };

export default async function EditWorldEntryPage({ params, searchParams }: PageProps<"/admin/world/[id]/edit">) {
  const { id } = await params;
  if (!(await getWriterOrRedirect(`/admin/world/${id}/edit`))) return <NotAWriter />;

  const desk = getDeskContent();
  const [entry, body, regions, viewer, query] = await Promise.all([
    desk.entries.getById(id),
    desk.entries.getBody(id),
    desk.world.getRegions(),
    getViewer(),
    searchParams,
  ]);
  if (!entry) notFound();
  if (!canEditStory(entry, viewer)) return <NotYourStory authorName={entry.authorName} />;
  const saved = typeof query.saved === "string" ? SAVED[query.saved] : undefined;

  return (
    <div>
      <h1 className="mb-8 font-display text-3xl font-medium">
        Edit <span className="italic">{entry.name}</span>
      </h1>
      {saved && (
        <p role="status" className="mb-8 border-l-4 border-accent bg-surface px-4 py-3">
          {saved}
          {entry.status === "published" ? " It's live in the World." : " Only writers can see it until it's published."}
        </p>
      )}
      {/* Keyed by version so a saved entry remounts the form with fresh values. */}
      <WorldEntryForm key={entry.updatedAt} entry={entry} body={body ?? ""} regions={regions} />
    </div>
  );
}
