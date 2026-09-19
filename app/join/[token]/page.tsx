import type { Metadata } from "next";
import Link from "next/link";
import { devWriterAllowed, githubOAuth, googleOAuth } from "@/lib/auth/config";
import { getViewer } from "@/lib/auth/viewer";
import { canAskToWrite, isWriterInvite } from "@/lib/auth/writers";
import { joinAsTestApplicant, joinWithThisAccount } from "./actions";

export const metadata: Metadata = { title: "Write for Vermunt", robots: { index: false, follow: false } };
// Depends on the invite secret and on who is signed in.
export const instant = false;

const primary = "inline-block rounded-md bg-accent px-5 py-2.5 text-center font-medium text-bg hover:opacity-90";
const secondary = "inline-block rounded-md border border-accent px-5 py-2.5 text-center font-medium text-accent hover:bg-accent hover:text-bg";

/**
 * Where the admin's invite link leads: the only way to ask to write. Signing
 * in here (or sending the request as the signed-in account) files a request
 * that the admin then approves or declines.
 */
export default async function JoinPage({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const [valid, viewer] = await Promise.all([isWriterInvite(token), getViewer()]);
  const user = viewer.kind === "user" ? viewer.user : null;

  let body: React.ReactNode;
  if (!valid) {
    body = (
      <>
        <h1 className="font-display text-4xl font-medium">This invitation has expired</h1>
        <p className="mt-4 leading-relaxed text-muted">
          The link isn&rsquo;t valid any more. Ask the site&rsquo;s admin for a new one.
        </p>
      </>
    );
  } else if (user && viewer.kind === "user" && viewer.entitlements.has("write:stories")) {
    body = (
      <>
        <h1 className="font-display text-4xl font-medium">You already write here</h1>
        <Link href="/admin" className={`${primary} mt-8`}>
          Go to the writer&rsquo;s desk
        </Link>
      </>
    );
  } else if (user?.writer?.status === "pending") {
    body = (
      <>
        <h1 className="font-display text-4xl font-medium">Your request is on its way</h1>
        <p className="mt-4 leading-relaxed text-muted">The site&rsquo;s admin will look at it; the desk opens once you&rsquo;re approved.</p>
      </>
    );
  } else {
    const href = (provider: string) => `/auth/${provider}?${new URLSearchParams({ intent: "writer", invite: token, next: "/admin" })}`;
    const asThisAccount = user && canAskToWrite(user) && user.writer?.status !== "revoked";
    body = (
      <>
        <h1 className="font-display text-4xl font-medium">Write for Vermunt</h1>
        <p className="mt-4 leading-relaxed">
          You&rsquo;ve been invited to write tales of Vermunt. Sign in and your request goes to the site&rsquo;s admin; once
          they approve it, the writer&rsquo;s desk opens for you.
        </p>
        {user?.writer?.status === "revoked" && (
          <p className="mt-4 text-muted">Your access to the desk was withdrawn earlier; only the admin can restore it.</p>
        )}
        <div className="mt-8 flex flex-col gap-3">
          {asThisAccount && (
            <form action={joinWithThisAccount}>
              <input type="hidden" name="invite" value={token} />
              <button type="submit" className={`${primary} w-full`}>
                Send my request as {user.name}
              </button>
            </form>
          )}
          {!asThisAccount && user?.writer?.status !== "revoked" && (
            <>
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
              {devWriterAllowed() && (
                <form action={joinAsTestApplicant}>
                  <input type="hidden" name="invite" value={token} />
                  <button type="submit" className={`${secondary} w-full`}>
                    Join as a new test account
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </>
    );
  }

  return <div className="mx-auto max-w-lg px-4 py-20 sm:px-6">{body}</div>;
}
