import type { AccessLevel } from "@/lib/content";

const LABELS: Partial<Record<AccessLevel, string>> = { members: "Members", premium: "Premium" };

/** Marks a tale that isn't open to everyone. Free stories get no badge. */
export function AccessBadge({ access, className = "" }: { access: AccessLevel; className?: string }) {
  const label = LABELS[access];
  if (!label) return null;
  return (
    <span className={`text-accent ${className}`}>
      <span aria-hidden>◆ </span>
      {label}
    </span>
  );
}
