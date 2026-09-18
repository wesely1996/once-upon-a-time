import type { MDXComponents } from "mdx/types";

/**
 * Elements and world components available inside story MDX. Story-specific
 * components (<Aside>, <StoryLink>, <RegionMention>…) get registered here.
 */
export const mdxComponents: MDXComponents = {
  hr: () => (
    <p aria-hidden className="my-10 text-center tracking-[1em] text-muted">
      ⁂
    </p>
  ),
};
