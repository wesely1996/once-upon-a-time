import type { StoryStatus } from "@/lib/content";

const LABELS: Record<StoryStatus, { text: string; className: string }> = {
  draft: { text: "Draft", className: "text-muted" },
  published: { text: "Published", className: "text-accent" },
  archived: { text: "Archived", className: "text-muted italic" },
};

export function StatusLabel({ status }: { status: StoryStatus }) {
  const label = LABELS[status];
  return <span className={`text-sm ${label.className}`}>{label.text}</span>;
}
