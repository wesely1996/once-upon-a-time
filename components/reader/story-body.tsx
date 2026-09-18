import { renderMdx } from "@/lib/mdx/render";

export async function StoryBody({ source }: { source: string }) {
  return <div className="story-body prose">{await renderMdx(source)}</div>;
}
