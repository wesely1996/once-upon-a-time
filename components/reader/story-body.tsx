import { getMentionIndex } from "@/lib/content/mentions";
import { renderMdx } from "@/lib/mdx/render";

/** `continued`: the rest of a text whose start is rendered above (no second initial). */
export async function StoryBody({ source, continued = false }: { source: string; continued?: boolean }) {
  if (!source.trim()) return null;
  // @mentions become links to the characters, places and stories they name.
  const mentions = await getMentionIndex();
  return <div className={`story-body prose ${continued ? "story-body-continued" : ""}`}>{await renderMdx(source, { mentions })}</div>;
}
