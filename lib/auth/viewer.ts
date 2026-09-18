import type { Viewer } from "@/lib/users/types";

/**
 * The current viewer. Until auth lands (Phase 3) everyone is anonymous, which
 * keeps story pages fully static and premium bodies withheld.
 */
export async function getViewer(): Promise<Viewer> {
  return { kind: "anonymous" };
}
