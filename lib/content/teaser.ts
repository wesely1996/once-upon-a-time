/**
 * Splits a Markdown/MDX body into its first `paragraphs` blocks and the rest,
 * on blank lines. Premium stories send the teaser to everyone and the rest
 * only to readers who may read it.
 */
export function splitStory(body: string, paragraphs: number): { teaser: string; rest: string } {
  const blocks = body
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  return { teaser: blocks.slice(0, paragraphs).join("\n\n"), rest: blocks.slice(paragraphs).join("\n\n") };
}

/** The teaser, and whether anything was held back. */
export function splitTeaser(body: string, paragraphs: number): { teaser: string; truncated: boolean } {
  const { teaser, rest } = splitStory(body, paragraphs);
  return { teaser, truncated: rest.length > 0 };
}

export const DEFAULT_TEASER_PARAGRAPHS = 3;
