import type { Route } from "next";
import Link from "next/link";
import type { AccessLevel } from "@/lib/content";

interface AccessGateProps {
  slug: string;
  /** "members" (an account is enough) or "premium" (a membership). */
  access: AccessLevel;
  /** Signed-in readers see a different message from visitors. */
  signedIn: boolean;
}

/**
 * Shown after the teaser to readers who can't read on: what the rest needs,
 * and how to get there. Payments come later, so premium says as much.
 */
export function AccessGate({ slug, access, signedIn }: AccessGateProps) {
  const members = access === "members";
  const heading = members ? "The rest of this tale is for readers with an account." : "The rest of this tale is for members.";
  const explanation = members
    ? "It costs nothing: sign in with Google or GitHub, and the whole tale opens. Your reading settings follow your account too."
    : signedIn
      ? "Memberships are on their way. Once they open, you’ll be able to read every premium tale in full. Until then, every free story in the library is yours to read."
      : "Memberships are on their way. If you already have access, sign in to keep reading.";

  return (
    <aside aria-label={members ? "For readers with an account" : "Premium story"} className="relative mt-4">
      <div aria-hidden className="pointer-events-none absolute -top-28 h-28 w-full bg-gradient-to-b from-transparent to-bg" />
      <div className="border-t border-rule pt-8 text-center">
        <p className="font-display text-2xl">{heading}</p>
        <p className="mx-auto mt-2 max-w-[42ch] text-base text-muted">{explanation}</p>
        {!signedIn && (
          <Link
            href={`/login?next=${encodeURIComponent(`/stories/${slug}`)}` as Route}
            className="mt-5 inline-block rounded-md border border-accent px-5 py-2 text-accent hover:bg-accent hover:text-bg"
          >
            Sign in
          </Link>
        )}
      </div>
    </aside>
  );
}
