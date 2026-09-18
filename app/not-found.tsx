import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-4xl font-medium">This page isn&rsquo;t on any shelf</h1>
      <p className="mt-4 text-muted">The link may be old, or the tale may have been renamed.</p>
      <Link href="/stories" className="mt-8 inline-block text-accent underline underline-offset-4">
        Go to the library
      </Link>
    </div>
  );
}
