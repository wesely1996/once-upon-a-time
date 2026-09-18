import "server-only";
import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import { mdxComponents } from "@/lib/mdx/components";
import { mdxComponentNames } from "./story-form";

/**
 * Catches story bodies that would break the published page: MDX syntax errors
 * (with the line), and components that don't exist (they compile fine but
 * crash when rendered).
 */
export async function checkStoryMdx(body: string): Promise<string | null> {
  const known = new Set(Object.keys(mdxComponents).filter((name) => /^[A-Z]/.test(name)));
  const unknown = mdxComponentNames(body).filter((name) => !known.has(name));
  if (unknown.length) {
    const available = known.size ? ` Available: ${[...known].map((n) => `<${n}>`).join(", ")}.` : " No story components exist yet.";
    return `Unknown component ${unknown.map((n) => `<${n}>`).join(", ")}.${available} To show a literal "<", write &lt;.`;
  }
  try {
    await compile(body, { remarkPlugins: [remarkGfm] });
    return null;
  } catch (error) {
    const { line, reason, message } = error as { line?: number; reason?: string; message?: string };
    return `${line ? `Line ${line}: ` : ""}${reason ?? message ?? "The story text couldn't be read as Markdown."}`;
  }
}
