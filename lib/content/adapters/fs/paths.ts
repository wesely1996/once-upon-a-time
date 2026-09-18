import path from "node:path";

export type ContentPaths = ReturnType<typeof createContentPaths>;

export function createContentPaths(root: string) {
  return {
    stories: path.join(root, "data", "stories.json"),
    regions: path.join(root, "data", "regions.json"),
    timeline: path.join(root, "data", "timeline.json"),
    map: path.join(root, "data", "map.json"),
    storiesDir: path.join(root, "content", "stories"),
    storyBody: (id: string) => path.join(root, "content", "stories", `${id}.mdx`),
    coversDir: path.join(root, "public", "covers"),
  };
}

export const contentPaths = createContentPaths(process.env.CONTENT_ROOT ?? process.cwd());
