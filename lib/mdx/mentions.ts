import type { WorldEntryKind } from "@/lib/content";

export interface MentionTarget {
  href: string;
  /** What the link reads as: the entry's or story's name. */
  label: string;
  kind: WorldEntryKind | "story";
}

/** Everything an @mention can point at, by address (slug). */
export type MentionIndex = ReadonlyMap<string, MentionTarget>;

/**
 * `@ilse-marrow`: an address at the start of a word, so an email address
 * (ilse@varrow.test) is left alone, and never ending on a hyphen, so "@ilse-"
 * reads as written.
 */
const MENTION = /(?<![\w@.])@([a-z0-9](?:[a-z0-9]|-(?=[a-z0-9]))*)/g;

type TextNode = { type: "text"; value: string };
type LinkNode = {
  type: "link";
  url: string;
  title: null;
  children: TextNode[];
  data: { hProperties: { className: string; "data-mention": string } };
};

/**
 * Splits one piece of text into the links its @mentions point at, keeping
 * anything that isn't a known address exactly as it was written.
 */
export function splitMentions(value: string, index: MentionIndex): (TextNode | LinkNode)[] {
  const nodes: (TextNode | LinkNode)[] = [];
  let last = 0;
  for (const match of value.matchAll(MENTION)) {
    const target = index.get(match[1]);
    if (!target) continue;
    const start = match.index;
    if (start > last) nodes.push({ type: "text", value: value.slice(last, start) });
    nodes.push({
      type: "link",
      url: target.href,
      title: null,
      children: [{ type: "text", value: target.label }],
      data: { hProperties: { className: "mention", "data-mention": target.kind } },
    });
    last = start + match[0].length;
  }
  if (nodes.length === 0) return [{ type: "text", value }];
  if (last < value.length) nodes.push({ type: "text", value: value.slice(last) });
  return nodes;
}

type Parent = { type: string; children?: unknown[] };

/**
 * Turns @mentions in story and world text into links. Text inside a link or
 * inline code is left alone: an address written there is meant literally.
 */
export function remarkMentions(index: MentionIndex) {
  return () => (tree: Parent) => {
    const walk = (node: Parent) => {
      if (!Array.isArray(node.children) || node.type === "link" || node.type === "linkReference") return;
      const children = node.children as Parent[];
      const next: unknown[] = [];
      for (const child of children) {
        if (child.type === "text") next.push(...splitMentions((child as unknown as TextNode).value, index));
        else {
          walk(child);
          next.push(child);
        }
      }
      node.children = next;
    };
    walk(tree);
  };
}
