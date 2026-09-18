import { renderMdx } from "@/lib/mdx/render";

export async function StoryBody({ source }: { source: string }) {
  return <div className="prose prose-story">{await renderMdx(source)}</div>;
}
