import { renderMdx } from "@/lib/mdx/render";

/** `continued`: the rest of a text whose start is rendered above (no second initial). */
export async function StoryBody({ source, continued = false }: { source: string; continued?: boolean }) {
  if (!source.trim()) return null;
  return <div className={`story-body prose ${continued ? "story-body-continued" : ""}`}>{await renderMdx(source)}</div>;
}
