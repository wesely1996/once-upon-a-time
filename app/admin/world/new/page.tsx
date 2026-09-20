import type { Metadata } from "next";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { WorldEntryForm } from "@/components/admin/world-entry-form";
import { getWriterOrRedirect } from "@/lib/auth/viewer";
import { getDeskContent } from "@/lib/content/backend";
import { worldEntryKindSchema } from "@/lib/content/schema";

export const metadata: Metadata = { title: "New entry" };
export const instant = false;

export default async function NewWorldEntryPage({ searchParams }: PageProps<"/admin/world/new">) {
  if (!(await getWriterOrRedirect("/admin/world/new"))) return <NotAWriter />;
  const [regions, query] = await Promise.all([getDeskContent().world.getRegions(), searchParams]);
  const kind = worldEntryKindSchema.safeParse(query.kind).data ?? "character";

  return (
    <div>
      <h1 className="mb-8 font-display text-3xl font-medium">New {kind}</h1>
      <WorldEntryForm regions={regions} defaultKind={kind} />
    </div>
  );
}
