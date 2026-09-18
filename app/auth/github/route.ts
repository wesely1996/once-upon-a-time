import { generateState, GitHub } from "arctic";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { githubOAuth } from "@/lib/auth/config";
import { OAUTH_NEXT_COOKIE, OAUTH_STATE_COOKIE } from "@/lib/auth/oauth";
import { safeReturnPath } from "@/lib/auth/redirects";

/** Starts GitHub sign-in: remembers a random state, then hands over to GitHub. */
export async function GET(request: NextRequest) {
  const config = githubOAuth();
  if (!config) return NextResponse.redirect(new URL("/login?error=writer-unavailable", request.url));

  const github = new GitHub(config.clientId, config.clientSecret, new URL("/auth/github/callback", request.url).toString());
  const state = generateState();
  // Only the public profile is needed: the writer allowlist is by GitHub username.
  const url = github.createAuthorizationURL(state, []);

  const jar = await cookies();
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/auth/github",
    maxAge: 60 * 10,
  } as const;
  jar.set(OAUTH_STATE_COOKIE, state, options);
  jar.set(OAUTH_NEXT_COOKIE, safeReturnPath(request.nextUrl.searchParams.get("next"), "/admin"), options);

  return NextResponse.redirect(url);
}
