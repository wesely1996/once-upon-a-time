import "server-only";
import { evaluate } from "@mdx-js/mdx";
import type { MDXComponents } from "mdx/types";
import * as runtime from "react/jsx-runtime";
import remarkGfm from "remark-gfm";
import remarkSmartypants from "remark-smartypants";
import { mdxComponents } from "./components";

/**
 * Compiles and renders a story body on the server. Only writer-authored MDX
 * ever reaches this (it executes as code), so it is never fed reader input.
 */
export async function renderMdx(source: string, components: MDXComponents = mdxComponents) {
  const { default: Content } = await evaluate(source, {
    ...runtime,
    remarkPlugins: [remarkGfm, remarkSmartypants],
  });
  return <Content components={components} />;
}
