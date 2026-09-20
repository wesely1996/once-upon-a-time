import path from "node:path";

export type ContentPaths = ReturnType<typeof createContentPaths>;

export function createContentPaths(root: string) {
  return {
    stories: path.join(root, "data", "stories.json"),
    regions: path.join(root, "data", "regions.json"),
    timeline: path.join(root, "data", "timeline.json"),
    maps: path.join(root, "data", "maps.json"),
    storiesDir: path.join(root, "content", "stories"),
    storyBody: (id: string) => path.join(root, "content", "stories", `${id}.mdx`),
    world: path.join(root, "data", "world.json"),
    worldDir: path.join(root, "content", "world"),
    worldBody: (id: string) => path.join(root, "content", "world", `${id}.mdx`),
    coversDir: path.join(root, "public", "covers"),
  };
}

export const contentPaths = createContentPaths(process.env.CONTENT_ROOT ?? process.cwd());
