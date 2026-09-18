import type { Route } from "next";

/**
 * Only same-site paths may be used as post-login destinations. Anything else
 * (absolute URLs, protocol-relative "//evil.example", backslash tricks) falls
 * back, so ?next= can't be used as an open redirect.
 */
export function safeReturnPath(next: unknown, fallback = "/"): Route {
  if (typeof next !== "string" || next.length > 512) return fallback as Route;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback as Route;
  if (/\p{Cc}/u.test(next)) return fallback as Route;
  return next as Route;
}
