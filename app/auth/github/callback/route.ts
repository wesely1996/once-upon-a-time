import { GitHub } from "arctic";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { signIn } from "@/lib/auth/accounts";
import { githubOAuth, writerGithubLogins } from "@/lib/auth/config";
import { OAUTH_NEXT_COOKIE, OAUTH_STATE_COOKIE } from "@/lib/auth/oauth";
import { safeReturnPath } from "@/lib/auth/redirects";

interface GitHubUser {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string;
}

/**
 * GitHub sends the reader back here. Allowlisted usernames become writers;
 * everyone else gets a normal reader account.
 */
export async function GET(request: NextRequest) {
  const fail = (reason: string) => NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));
  const config = githubOAuth();
  if (!config) return fail("writer-unavailable");

  const jar = await cookies();
  const expectedState = jar.get(OAUTH_STATE_COOKIE)?.value;
  const next = safeReturnPath(jar.get(OAUTH_NEXT_COOKIE)?.value, "/admin");
  jar.delete({ name: OAUTH_STATE_COOKIE, path: "/auth/github" });
  jar.delete({ name: OAUTH_NEXT_COOKIE, path: "/auth/github" });

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  if (!code || !state || !expectedState || state !== expectedState) return fail("github-state");

  let profile: GitHubUser;
  try {
    const github = new GitHub(config.clientId, config.clientSecret, new URL("/auth/github/callback", request.url).toString());
    const tokens = await github.validateAuthorizationCode(code);
    const response = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokens.accessToken()}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "once-upon-a-time",
      },
      cache: "no-store",
    });
    if (!response.ok) return fail("github-profile");
    profile = (await response.json()) as GitHubUser;
  } catch {
    return fail("github-exchange");
  }

  const isWriter = writerGithubLogins().has(profile.login.toLowerCase());
  await signIn({
    id: `github:${profile.id}`,
    name: profile.name || profile.login,
    email: "",
    image: profile.avatar_url,
    role: isWriter ? "writer" : "reader",
    provider: "github",
    login: profile.login,
  });

  return NextResponse.redirect(new URL(isWriter ? next : "/login?error=not-a-writer", request.url));
}
