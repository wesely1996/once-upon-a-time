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

/** GitHub usernames allowed to write, e.g. WRITER_GITHUB_LOGINS=wesely1996,other-writer */
export function writerGithubLogins(): Set<string> {
  return new Set(
    (process.env.WRITER_GITHUB_LOGINS ?? "")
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

/**
 * The "Try a membership" demo account: a reader with an active (simulated)
 * membership, for trying premium stories before payments exist. Off unless
 * switched on; turning it on in production gives anyone free premium access.
 */
export function demoMembershipEnabled(): boolean {
  return process.env.DEMO_MEMBERSHIP === "1";
}

/**
 * The simulated writer account (no GitHub needed) for local development and
 * tests. It must be switched on explicitly and can never run in Vercel production.
 */
export function devWriterAllowed(): boolean {
  return process.env.AUTH_ALLOW_DEV_WRITER === "1" && process.env.VERCEL_ENV !== "production";
}
