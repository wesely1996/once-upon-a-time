import { generateState, GitHub } from "arctic";
import type { NextRequest } from "next/server";
import { githubOAuth } from "@/lib/auth/config";
import { beginOAuth, signInFailed } from "@/lib/auth/oauth";

/** Starts GitHub sign-in (?intent=reader|writer&next=/path, plus &invite=… from a writer invite link). */
export async function GET(request: NextRequest) {
  const config = githubOAuth();
  if (!config) return signInFailed(request, "github-unavailable");

  const github = new GitHub(config.clientId, config.clientSecret, new URL("/auth/github/callback", request.url).toString());
  const state = generateState();
  // Only the public profile: the name for bylines, the username for the admin list.
  return beginOAuth(request, github.createAuthorizationURL(state, []), state);
}
