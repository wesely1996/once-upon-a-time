import type { Metadata } from "next";
import Link from "next/link";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { StatusLabel } from "@/components/admin/status-label";
import { canEditStory } from "@/lib/auth/policy";
import { getViewer, getWriterOrRedirect } from "@/lib/auth/viewer";
import { getDeskContent } from "@/lib/content/backend";
import { WORLD_KINDS, worldKindOf } from "@/lib/content/world";

export const metadata: Metadata = { title: "The World" };
export const instant = false;

/** The writer's own characters and places (all of them, for the admin). */
export default async function AdminWorldPage() {
  const writer = await getWriterOrRedirect("/admin/world");
  if (!writer) return <NotAWriter />;
  const viewer = await getViewer();
  const isAdmin = writer.role === "admin";

  const desk = getDeskContent();
  const [all, regions] = await Promise.all([desk.entries.list({ status: "any" }), desk.world.getRegions()]);
  const entries = all.filter((entry) => canEditStory(entry, viewer));
  const regionName = new Map(regions.map((r) => [r.id, r.name]));

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-display text-3xl font-medium">{isAdmin ? "The World" : "Your part of the World"}</h1>
        <div className="flex gap-4">
          {WORLD_KINDS.map(({ kind, title }) => (
            <Link key={kind} href={`/admin/world/new?kind=${kind}`} className="text-accent underline underline-offset-4">
              New {title.replace(/s$/, "").toLowerCase()}
            </Link>
          ))}
        </div>
      </div>
      <p className="mt-2 text-muted">
        Characters and places readers can follow from a story. Write @{"{address}"} in a story or an entry to link here.
      </p>

      {entries.length === 0 ? (
        <p className="mt-10">Nothing written down yet.</p>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[42rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-rule text-sm text-muted">
                <th scope="col" className="py-2 pr-4 font-normal">Name</th>
                <th scope="col" className="py-2 pr-4 font-normal">Kind</th>
                <th scope="col" className="py-2 pr-4 font-normal">Status</th>
                {isAdmin && <th scope="col" className="py-2 pr-4 font-normal">Written by</th>}
                <th scope="col" className="py-2 pr-4 font-normal">Region</th>
                <th scope="col" className="py-2 font-normal"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id} className="border-b border-rule align-baseline">
                  <td className="py-3 pr-4">
                    <Link href={`/admin/world/${entry.id}/edit`} className="font-display text-lg hover:text-accent">
                      {entry.name}
                    </Link>
                    <span className="block text-sm text-muted">@{entry.slug}</span>
                  </td>
                  <td className="py-3 pr-4 text-sm">{worldKindOf(entry.kind).title.replace(/s$/, "")}</td>
                  <td className="py-3 pr-4">
                    <StatusLabel status={entry.status} />
                  </td>
                  {isAdmin && (
                    <td className="py-3 pr-4 text-sm">
                      {entry.authorName ?? <span className="text-muted italic">No author yet</span>}
                    </td>
                  )}
                  <td className="py-3 pr-4 text-sm text-muted">{entry.regionId ? (regionName.get(entry.regionId) ?? entry.regionId) : "—"}</td>
                  <td className="py-3 text-right text-sm whitespace-nowrap">
                    <Link href={`/admin/world/${entry.id}/edit`} className="text-accent hover:underline">
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
