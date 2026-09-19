import type { Metadata } from "next";
import { Suspense } from "react";
import { demoMembershipEnabled, devWriterAllowed, githubOAuth, googleOAuth } from "@/lib/auth/config";
import { safeReturnPath } from "@/lib/auth/redirects";
import { enterAsReader, signInAsTestAccount, tryMembership } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  "writer-unavailable": "Writer sign-in isn't set up on this site yet.",
  "github-unavailable": "GitHub sign-in isn't set up on this site.",
  "google-unavailable": "Google sign-in isn't set up on this site.",
  "github-state": "The GitHub sign-in expired or was started in another tab. Try again.",
  "google-state": "The Google sign-in expired or was started in another tab. Try again.",
  "github-exchange": "GitHub didn't confirm the sign-in. Try again.",
  "google-exchange": "Google didn't confirm the sign-in. Try again.",
  "github-profile": "GitHub didn't share your profile. Try again.",
  "google-profile": "Google didn't share your profile. Try again.",
};

const primary = "inline-block rounded-md bg-accent px-5 py-2.5 text-center font-medium text-bg hover:opacity-90";
const secondary = "inline-block rounded-md border border-accent px-5 py-2.5 text-center font-medium text-accent hover:bg-accent hover:text-bg";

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

/** Links that start Google or GitHub sign-in, for reading or for writing. */
function ProviderLinks({ intent, next, className }: { intent: "reader" | "writer"; next: string; className: string }) {
  const href = (provider: string) => {
    const params = new URLSearchParams({ intent });
    if (next) params.set("next", next);
    return `/auth/${provider}?${params}`;
  };
  return (
    <>
      {googleOAuth() && (
        <a href={href("google")} className={className}>
          Continue with Google
        </a>
      )}
      {githubOAuth() && (
        <a href={href("github")} className={className}>
          Continue with GitHub
        </a>
      )}
    </>
  );
}

async function SignInOptions({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = safeReturnPath(typeof params.next === "string" ? params.next : undefined, "");
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;
  const membership = demoMembershipEnabled();
  const testAccounts = devWriterAllowed();
  const writerSignIn = Boolean(googleOAuth() || githubOAuth());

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
            Sign in to keep your reading settings with your account, so they follow you from device to device. Or look
            around as a guest.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <ProviderLinks intent="reader" next={next} className={primary} />
            <form action={enterAsReader}>
              <input type="hidden" name="next" value={next} />
              <button type="submit" className={writerSignIn ? `${secondary} w-full` : primary}>
                Enter as a reader
              </button>
            </form>
          </div>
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
              <button type="submit" className={primary}>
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
            Write your own tales of Vermunt at the writer&rsquo;s desk. New writers are approved by the site&rsquo;s admin
            before they can start; sign in and your request is sent.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <ProviderLinks intent="writer" next={next} className={secondary} />
            {testAccounts && (
              <form action={signInAsTestAccount} className="flex flex-col gap-3">
                <input type="hidden" name="next" value={next} />
                <p className="text-sm text-muted">Test accounts on this machine, no password needed:</p>
                <button type="submit" name="account" value="writer" className={secondary}>
                  Sign in as a writer
                </button>
                <button type="submit" name="account" value="admin" className={secondary}>
                  Sign in as the admin
                </button>
                <button type="submit" name="account" value="applicant" className={secondary}>
                  Ask to write, as a new account
                </button>
              </form>
            )}
            {!writerSignIn && !testAccounts && <p className="text-sm text-muted">Writer sign-in isn&rsquo;t available on this site yet.</p>}
          </div>
        </section>
      </div>
    </>
  );
}
