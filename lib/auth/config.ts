import "server-only";

/**
 * Auth configuration from the environment. Read lazily so a missing secret only
 * breaks the routes that need it, not the whole (mostly static) site.
 */

export function sessionSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET is missing or shorter than 32 characters. Generate one with " +
        "`node -e \"console.log(require('crypto').randomBytes(32).toString('base64url'))\"` and put it in .env.local.",
    );
  }
  return new TextEncoder().encode(secret);
}

/**
 * GitHub usernames of the site's admins, e.g. ADMIN_GITHUB_LOGINS=wesely1996. Admins
 * approve new writers and can edit every story. (WRITER_GITHUB_LOGINS, the
 * older name, is still read if ADMIN_GITHUB_LOGINS isn't set.)
 */
export function adminGithubLogins(): Set<string> {
  return new Set(
    (process.env.ADMIN_GITHUB_LOGINS ?? process.env.WRITER_GITHUB_LOGINS ?? "")
      .split(",")
      .map((login) => login.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function githubOAuth(): { clientId: string; clientSecret: string } | null {
  const clientId = process.env.AUTH_GITHUB_ID;
  const clientSecret = process.env.AUTH_GITHUB_SECRET;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/** Google sign-in (an OAuth client from Google Cloud; callback: <site>/auth/google/callback). */
export function googleOAuth(): { clientId: string; clientSecret: string } | null {
  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/**
 * The "Try a membership" demo account: a reader with an active (simulated)
 * membership, for trying premium stories before payments exist. Off unless
 * switched on; turning it on in production gives anyone free premium access.
 */
export function demoMembershipEnabled(): boolean {
  return process.env.DEMO_MEMBERSHIP === "1";
}

/**
 * The simulated test accounts (writer, admin, and new applicants; no GitHub or
 * Google needed) for local development and tests. They must be switched on
 * explicitly and can never run in Vercel production.
 */
export function devWriterAllowed(): boolean {
  return process.env.AUTH_ALLOW_DEV_WRITER === "1" && process.env.VERCEL_ENV !== "production";
}
