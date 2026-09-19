import { GitHub } from "arctic";
import type { NextRequest } from "next/server";
import { githubOAuth } from "@/lib/auth/config";
import { finishSignIn, signInFailed, takeOAuthCookies } from "@/lib/auth/oauth";

interface GitHubUser {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string;
}

/** GitHub sends the person back here. */
export async function GET(request: NextRequest) {
  const config = githubOAuth();
  if (!config) return signInFailed(request, "github-unavailable");
  const { code, intent, next, invite } = await takeOAuthCookies(request);
  if (!code) return signInFailed(request, "github-state");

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
    if (!response.ok) return signInFailed(request, "github-profile");
    profile = (await response.json()) as GitHubUser;
  } catch {
    return signInFailed(request, "github-exchange");
  }

  return finishSignIn(
    request,
    {
      id: `github:${profile.id}`,
      name: profile.name || profile.login,
      email: "",
      image: profile.avatar_url,
      provider: "github",
      login: profile.login,
    },
    intent,
    next,
    invite,
  );
}
