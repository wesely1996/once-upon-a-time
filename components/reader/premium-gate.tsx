/**
 * Shown after the teaser of a premium story. Memberships arrive in a later
 * phase; this marks where the offer will go.
 */
export function PremiumGate() {
  return (
    <aside aria-label="Premium story" className="relative mt-4">
      <div aria-hidden className="pointer-events-none absolute -top-28 h-28 w-full bg-gradient-to-b from-transparent to-bg" />
      <div className="border-t border-rule pt-8 text-center">
        <p className="font-display text-2xl">The rest of this tale is for members.</p>
        <p className="mx-auto mt-2 max-w-[40ch] text-base text-muted">
          Memberships are on their way. Until then, every free story in the library is yours to read.
        </p>
      </div>
    </aside>
  );
}
