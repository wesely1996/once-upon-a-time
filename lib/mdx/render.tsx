import "server-only";
import { evaluate } from "@mdx-js/mdx";
import type { MDXComponents } from "mdx/types";
import * as runtime from "react/jsx-runtime";
import remarkGfm from "remark-gfm";
import remarkSmartypants from "remark-smartypants";
import { mdxComponents } from "./components";
import { remarkMentions, type MentionIndex } from "./mentions";

/**
 * Compiles and renders a story body on the server. Only writer-authored MDX
 * ever reaches this (it executes as code), so it is never fed reader input.
 */
export async function renderMdx(source: string, { components = mdxComponents, mentions }: { components?: MDXComponents; mentions?: MentionIndex } = {}) {
  const { default: Content } = await evaluate(source, {
    ...runtime,
    remarkPlugins: [remarkGfm, remarkSmartypants, ...(mentions ? [remarkMentions(mentions)] : [])],
  });
  return <Content components={components} />;
}
