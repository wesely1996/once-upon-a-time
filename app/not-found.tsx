import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-24 text-center">
      <p className="text-sm uppercase tracking-[0.2em] text-muted">Lost in the stacks</p>
      <h1 className="mt-3 text-3xl">This page isn&rsquo;t on any shelf.</h1>
      <Link href="/stories" className="mt-8 inline-block text-accent underline underline-offset-4">
        Return to the library
      </Link>
    </main>
  );
}
