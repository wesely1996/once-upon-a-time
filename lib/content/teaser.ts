/**
 * First `paragraphs` blocks of a Markdown/MDX body, split on blank lines.
 * Used to send only a teaser of premium stories to viewers who can't read them.
 */
export function splitTeaser(body: string, paragraphs: number): { teaser: string; truncated: boolean } {
  const blocks = body
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  return {
    teaser: blocks.slice(0, paragraphs).join("\n\n"),
    truncated: blocks.length > paragraphs,
  };
}

export const DEFAULT_TEASER_PARAGRAPHS = 3;
