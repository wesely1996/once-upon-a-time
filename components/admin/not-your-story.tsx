import Link from "next/link";

/** Shown when a writer opens another writer's story at the desk. */
export function NotYourStory({ authorName }: { authorName?: string }) {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <h1 className="font-display text-3xl font-medium">This story isn&rsquo;t yours to edit</h1>
      <p className="mt-4 text-muted">
        {authorName ? `It was written by ${authorName}. ` : ""}Writers can edit only their own stories; the site&rsquo;s admin
        can edit any of them.
      </p>
      <Link href="/admin" className="mt-8 inline-block text-accent underline underline-offset-4">
        Back to your stories
      </Link>
    </div>
  );
}
