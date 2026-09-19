import type { Metadata } from "next";
import { Suspense } from "react";
import { demoMembershipEnabled, devWriterAllowed, githubOAuth, googleOAuth } from "@/lib/auth/config";
import { safeReturnPath } from "@/lib/auth/redirects";
import { signInAsTestAccount, tryMembership } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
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
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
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
  const href = (provider: string) => `/auth/${provider}${next ? `?${new URLSearchParams({ next })}` : ""}`;
  const providers = Boolean(googleOAuth() || githubOAuth());

  return (
    <>
      {error && (
        <p role="alert" className="mt-6 border-l-4 border-rubric bg-surface px-4 py-3">
          {error}
        </p>
      )}
      <p className="mt-6 leading-relaxed">
        Everything in the library is open to read without an account. Sign in to keep your reading settings on every
        device, or to write if you&rsquo;re one of Vermunt&rsquo;s writers.
      </p>
      <div className="mt-8 flex flex-col gap-3">
        {googleOAuth() && (
          <a href={href("google")} className={primary}>
            Continue with Google
          </a>
        )}
        {githubOAuth() && (
          <a href={href("github")} className={primary}>
            Continue with GitHub
          </a>
        )}
        {!providers && <p className="text-muted">Sign-in isn&rsquo;t set up on this site yet.</p>}
      </div>
      <p className="mt-6 text-sm text-muted">New writers join by invitation: the site&rsquo;s admin sends you a link.</p>

      {(devWriterAllowed() || demoMembershipEnabled()) && (
        <section aria-labelledby="test-heading" className="mt-12 border-t border-rule pt-8">
          <h2 id="test-heading" className="font-display text-xl font-medium">
            Test accounts
          </h2>
          <p className="mt-2 text-sm text-muted">On this machine only, no password needed.</p>
          <div className="mt-4 flex flex-col gap-3">
            {devWriterAllowed() && (
              <form action={signInAsTestAccount} className="flex flex-col gap-3">
                <input type="hidden" name="next" value={next} />
                <button type="submit" name="account" value="reader" className={secondary}>
                  Sign in as a test reader
                </button>
                <button type="submit" name="account" value="writer" className={secondary}>
                  Sign in as a writer
                </button>
                <button type="submit" name="account" value="admin" className={secondary}>
                  Sign in as the admin
                </button>
              </form>
            )}
            {demoMembershipEnabled() && (
              <form action={tryMembership}>
                <input type="hidden" name="next" value={next} />
                <button type="submit" className={`${secondary} w-full`}>
                  Try a membership
                </button>
              </form>
            )}
          </div>
        </section>
      )}
    </>
  );
}
