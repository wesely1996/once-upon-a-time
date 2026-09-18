/**
 * Shown after the teaser of a premium story. No sign-up flow yet (Phase 5);
 * this marks where it goes.
 */
export function PremiumGate() {
  return (
    <aside className="relative mt-2">
      <div aria-hidden className="pointer-events-none absolute -top-24 h-24 w-full bg-gradient-to-b from-transparent to-bg" />
      <div className="rounded border border-border bg-surface px-6 py-8 text-center">
        <p className="text-xs uppercase tracking-widest text-accent">◆ Premium story</p>
        <p className="mt-3 text-lg">The rest of this tale is for members of the library.</p>
        <p className="mt-2 text-sm text-muted">Memberships are coming soon.</p>
      </div>
    </aside>
  );
}
