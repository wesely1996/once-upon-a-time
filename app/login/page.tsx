import type { Metadata } from "next";
import { Suspense } from "react";
import { demoMembershipEnabled, devWriterAllowed, githubOAuth } from "@/lib/auth/config";
import { safeReturnPath } from "@/lib/auth/redirects";
import { enterAsReader, signInAsWriter, tryMembership } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  "writer-unavailable": "Writer sign-in isn't set up on this site yet. Configure GitHub sign-in to enable it.",
  "github-state": "The GitHub sign-in expired or was started in another tab. Try again.",
  "github-exchange": "GitHub didn't confirm the sign-in. Try again.",
  "github-profile": "GitHub didn't share your profile. Try again.",
  "not-a-writer": "You're signed in as a reader. That GitHub account isn't on the writers list.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-4xl font-medium sm:text-5xl">Sign in</h1>
      <Suspense fallback={<p className="mt-10 text-muted">Loading sign-in options…</p>}>
        <SignInOptions searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SignInOptions({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = safeReturnPath(typeof params.next === "string" ? params.next : undefined, "");
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;
  const writerMethod = devWriterAllowed() ? "dev" : githubOAuth() ? "github" : null;
  const membership = demoMembershipEnabled();

  return (
    <>
      {error && (
        <p role="alert" className="mt-6 max-w-prose border-l-4 border-rubric bg-surface px-4 py-3">
          {error}
        </p>
      )}
      <div className={`mt-10 grid gap-px overflow-hidden rounded-md border border-rule bg-rule ${membership ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        <section aria-labelledby="reader-heading" className="flex flex-col bg-bg p-6 sm:p-8">
          <h2 id="reader-heading" className="font-display text-2xl font-medium">
            Readers
          </h2>
          <p className="mt-3 flex-1 leading-relaxed">
            Try the library with the shared guest reader account. Your reading settings are kept with the account, so
            they follow you from device to device.
          </p>
          <form action={enterAsReader} className="mt-6">
            <input type="hidden" name="next" value={next} />
            <button type="submit" className="rounded-md bg-accent px-5 py-2.5 font-medium text-bg hover:opacity-90">
              Enter as a reader
            </button>
          </form>
        </section>

        {membership && (
          <section aria-labelledby="member-heading" className="flex flex-col bg-bg p-6 sm:p-8">
            <h2 id="member-heading" className="font-display text-2xl font-medium">
              Members
            </h2>
            <p className="mt-3 flex-1 leading-relaxed">
              See what a membership will be like: a guest account that can read every premium tale in full.
            </p>
            <form action={tryMembership} className="mt-6">
              <input type="hidden" name="next" value={next} />
              <button type="submit" className="rounded-md bg-accent px-5 py-2.5 font-medium text-bg hover:opacity-90">
                Try a membership
              </button>
            </form>
          </section>
        )}

        <section aria-labelledby="writer-heading" className="flex flex-col bg-bg p-6 sm:p-8">
          <h2 id="writer-heading" className="font-display text-2xl font-medium">
            Writers
          </h2>
          <p className="mt-3 flex-1 leading-relaxed">
            Write, edit and publish stories from the writer&rsquo;s desk.
            {writerMethod === "github" && " You'll sign in with your GitHub account."}
            {writerMethod === "dev" && " This site uses a local test writer account; no password needed."}
          </p>
          {writerMethod ? (
            <form action={signInAsWriter} className="mt-6">
              <input type="hidden" name="next" value={next} />
              <button
                type="submit"
                className="rounded-md border border-accent px-5 py-2.5 font-medium text-accent hover:bg-accent hover:text-bg"
              >
                {writerMethod === "github" ? "Sign in with GitHub" : "Sign in as a writer"}
              </button>
            </form>
          ) : (
            <p className="mt-6 text-sm text-muted">Writer sign-in isn&rsquo;t available on this site yet.</p>
          )}
        </section>
      </div>
    </>
  );
}
