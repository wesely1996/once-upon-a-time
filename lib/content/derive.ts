/** Words per minute for reading-time estimates. */
const WORDS_PER_MINUTE = 230;

/**
 * Derived story fields, recomputed on every body save. Deliberately simple
 * (whitespace split) so the validator and writer always agree.
 */
export function deriveStoryStats(body: string) {
  const wordCount = body.split(/\s+/).filter(Boolean).length;
  return { wordCount, readingMinutes: Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE)) };
}
