import path from "node:path";

const root = process.env.CONTENT_ROOT ?? process.cwd();

export const contentPaths = {
  stories: path.join(root, "data", "stories.json"),
  regions: path.join(root, "data", "regions.json"),
  timeline: path.join(root, "data", "timeline.json"),
  map: path.join(root, "data", "map.json"),
  storyBody: (id: string) => path.join(root, "content", "stories", `${id}.mdx`),
};
