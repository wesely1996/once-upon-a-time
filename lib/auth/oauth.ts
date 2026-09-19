import "server-only";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { signIn } from "./accounts";
import { safeReturnPath } from "./redirects";
import type { SessionProvider } from "./token";
import { requestWriterAccessWithInvite } from "./writers";

/** Short-lived cookies that carry OAuth state across the redirect to GitHub or Google. */
const COOKIES = { state: "oauth_state", verifier: "oauth_verifier", next: "oauth_next", intent: "oauth_intent", invite: "oauth_invite" } as const;
const COOKIE_PATH = "/auth";

/** "writer" when the sign-in started from the admin's invite link (with its secret); otherwise "reader". */
export type SignInIntent = "reader" | "writer";

export function parseIntent(value: string | null | undefined): SignInIntent {
  return value === "writer" ? "writer" : "reader";
}

/**
 * Remembers the state (and PKCE verifier), where to return to and why, and the
 * writer invite if the sign-in started from one, then hands over to the provider.
 */
export async function beginOAuth(request: NextRequest, authorizationUrl: URL, state: string, codeVerifier?: string) {
  const intent = parseIntent(request.nextUrl.searchParams.get("intent"));
  const invite = request.nextUrl.searchParams.get("invite");
  // Empty when the sign-in didn't start from a particular page: see finishSignIn.
  const next = safeReturnPath(request.nextUrl.searchParams.get("next"), "");
  const jar = await cookies();
  const options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: COOKIE_PATH, maxAge: 60 * 10 } as const;
  jar.set(COOKIES.state, state, options);
  jar.set(COOKIES.intent, intent, options);
  if (next) jar.set(COOKIES.next, next, options);
  if (codeVerifier) jar.set(COOKIES.verifier, codeVerifier, options);
  if (invite) jar.set(COOKIES.invite, invite, options);
  return NextResponse.redirect(authorizationUrl);
}

/** Reads and clears the remembered values. `state` is null unless the one in the URL matches. */
export async function takeOAuthCookies(request: NextRequest) {
  const jar = await cookies();
  const expected = jar.get(COOKIES.state)?.value;
  const intent = parseIntent(jar.get(COOKIES.intent)?.value);
  const next = safeReturnPath(jar.get(COOKIES.next)?.value, "");
  const codeVerifier = jar.get(COOKIES.verifier)?.value;
  const invite = jar.get(COOKIES.invite)?.value;
  for (const name of Object.values(COOKIES)) jar.delete({ name, path: COOKIE_PATH });

  const state = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const valid = Boolean(code && state && expected && state === expected);
  return { code: valid ? code : null, codeVerifier, intent, next, invite };
}

export interface OAuthProfile {
  id: string;
  name: string;
  email: string;
  image?: string;
  provider: Extract<SessionProvider, "github" | "google">;
  login?: string;
}

/**
 * Signs the account in. Only a sign-in that came through the admin's invite link
 * (with the current invite) asks for writer access; the desk then shows where
 * that request stands. Signing in anywhere else never files a request.
 */
export async function finishSignIn(request: NextRequest, profile: OAuthProfile, intent: SignInIntent, next: string, invite?: string) {
  const user = await signIn(profile);
  if (intent === "writer" && user.role === "reader" && invite) await requestWriterAccessWithInvite(user.id, invite);
  return NextResponse.redirect(new URL(next || landingFor(user.role), request.url));
}

/** Where a sign-in lands when it didn't start from a particular page: writers at their desk, readers in the library. */
export function landingFor(role: "reader" | "writer" | "admin") {
  return role === "reader" ? "/stories" : "/admin";
}

export function signInFailed(request: NextRequest, reason: string) {
  return NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));
}
