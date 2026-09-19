import { generateCodeVerifier, generateState, Google } from "arctic";
import type { NextRequest } from "next/server";
import { googleOAuth } from "@/lib/auth/config";
import { beginOAuth, signInFailed } from "@/lib/auth/oauth";

/** Starts Google sign-in (?intent=reader|writer&next=/path, plus &invite=… from a writer invite link). */
export async function GET(request: NextRequest) {
  const config = googleOAuth();
  if (!config) return signInFailed(request, "google-unavailable");

  const google = new Google(config.clientId, config.clientSecret, new URL("/auth/google/callback", request.url).toString());
  const state = generateState();
  const codeVerifier = generateCodeVerifier();
  const url = google.createAuthorizationURL(state, codeVerifier, ["openid", "profile", "email"]);
  // Always let people pick the account, rather than silently reusing the last one.
  url.searchParams.set("prompt", "select_account");
  return beginOAuth(request, url, state, codeVerifier);
}
