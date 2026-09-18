import Link from "next/link";

export function NotAWriter() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-medium">This is the writer&rsquo;s desk</h1>
      <p className="mt-4 text-muted">
        You&rsquo;re signed in as a reader. Sign out and sign in with a writer account to write and publish stories.
      </p>
      <Link href="/stories" className="mt-8 inline-block text-accent underline underline-offset-4">
        Go to the library
      </Link>
    </div>
  );
}
