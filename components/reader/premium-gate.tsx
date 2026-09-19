import type { Route } from "next";
import Link from "next/link";

interface PremiumGateProps {
  slug: string;
  /** Signed-in readers without a membership see a different message from visitors. */
  signedIn: boolean;
}

/**
 * Shown after the teaser of a premium story to readers who can't read on.
 * Payments come later; this says what the story is and what to do now.
 */
export function PremiumGate({ slug, signedIn }: PremiumGateProps) {
  const back = `/stories/${slug}`;
  return (
    <aside aria-label="Premium story" className="relative mt-4">
      <div aria-hidden className="pointer-events-none absolute -top-28 h-28 w-full bg-gradient-to-b from-transparent to-bg" />
      <div className="border-t border-rule pt-8 text-center">
        <p className="font-display text-2xl">The rest of this tale is for members.</p>
        {signedIn ? (
          <p className="mx-auto mt-2 max-w-[42ch] text-base text-muted">
            Memberships are on their way. Once they open, you&rsquo;ll be able to read every premium tale in full. Until
            then, every free story in the library is yours to read.
          </p>
        ) : (
          <>
            <p className="mx-auto mt-2 max-w-[42ch] text-base text-muted">
              Memberships are on their way. If you already have access, sign in to keep reading.
            </p>
            <Link
              href={`/login?next=${encodeURIComponent(back)}` as Route}
              className="mt-5 inline-block rounded-md border border-accent px-5 py-2 text-accent hover:bg-accent hover:text-bg"
            >
              Sign in
            </Link>
          </>
        )}
      </div>
    </aside>
  );
}
