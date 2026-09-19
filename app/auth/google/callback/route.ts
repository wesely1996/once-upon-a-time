import { decodeIdToken, Google } from "arctic";
import type { NextRequest } from "next/server";
import { googleOAuth } from "@/lib/auth/config";
import { finishSignIn, signInFailed, takeOAuthCookies } from "@/lib/auth/oauth";

interface GoogleClaims {
  sub: string;
  name?: string;
  given_name?: string;
  email?: string;
  picture?: string;
}

/** Google sends the person back here. */
export async function GET(request: NextRequest) {
  const config = googleOAuth();
  if (!config) return signInFailed(request, "google-unavailable");
  const { code, codeVerifier, intent, next, invite } = await takeOAuthCookies(request);
  if (!code || !codeVerifier) return signInFailed(request, "google-state");

  let claims: GoogleClaims;
  try {
    const google = new Google(config.clientId, config.clientSecret, new URL("/auth/google/callback", request.url).toString());
    const tokens = await google.validateAuthorizationCode(code, codeVerifier);
    // The ID token comes straight from Google's token endpoint over TLS, so its claims can be read directly.
    claims = decodeIdToken(tokens.idToken()) as GoogleClaims;
    if (typeof claims.sub !== "string") return signInFailed(request, "google-profile");
  } catch {
    return signInFailed(request, "google-exchange");
  }

  return finishSignIn(
    request,
    {
      id: `google:${claims.sub}`,
      name: claims.name || claims.given_name || claims.email?.split("@")[0] || "Reader",
      email: claims.email ?? "",
      image: claims.picture,
      provider: "google",
    },
    intent,
    next,
    invite,
  );
}
