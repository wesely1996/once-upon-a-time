import "server-only";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { signIn } from "./accounts";
import { safeReturnPath } from "./redirects";
import type { SessionProvider } from "./token";
import { requestWriterAccess } from "./writers";

/** Short-lived cookies that carry OAuth state across the redirect to GitHub or Google. */
const COOKIES = { state: "oauth_state", verifier: "oauth_verifier", next: "oauth_next", intent: "oauth_intent" } as const;
const COOKIE_PATH = "/auth";

/** Why someone is signing in: to read, or to write (which asks the admin for access). */
export type SignInIntent = "reader" | "writer";

export function parseIntent(value: string | null | undefined): SignInIntent {
  return value === "writer" ? "writer" : "reader";
}

const defaultNext = (intent: SignInIntent) => (intent === "writer" ? "/admin" : "/stories");

/** Remembers the state (and PKCE verifier), where to return to and why, then hands over to the provider. */
export async function beginOAuth(request: NextRequest, authorizationUrl: URL, state: string, codeVerifier?: string) {
  const intent = parseIntent(request.nextUrl.searchParams.get("intent"));
  const next = safeReturnPath(request.nextUrl.searchParams.get("next"), defaultNext(intent));
  const jar = await cookies();
  const options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: COOKIE_PATH, maxAge: 60 * 10 } as const;
  jar.set(COOKIES.state, state, options);
  jar.set(COOKIES.intent, intent, options);
  jar.set(COOKIES.next, next, options);
  if (codeVerifier) jar.set(COOKIES.verifier, codeVerifier, options);
  return NextResponse.redirect(authorizationUrl);
}

/** Reads and clears the remembered values. `state` is null unless the one in the URL matches. */
export async function takeOAuthCookies(request: NextRequest) {
  const jar = await cookies();
  const expected = jar.get(COOKIES.state)?.value;
  const intent = parseIntent(jar.get(COOKIES.intent)?.value);
  const next = safeReturnPath(jar.get(COOKIES.next)?.value, defaultNext(intent));
  const codeVerifier = jar.get(COOKIES.verifier)?.value;
  for (const name of Object.values(COOKIES)) jar.delete({ name, path: COOKIE_PATH });

  const state = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const valid = Boolean(code && state && expected && state === expected);
  return { code: valid ? code : null, codeVerifier, intent, next };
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
 * Signs the account in. Signing in to write asks the admin for writer access
 * (unless the account already writes or has asked before); the desk then shows
 * where that request stands.
 */
export async function finishSignIn(request: NextRequest, profile: OAuthProfile, intent: SignInIntent, next: string) {
  const user = await signIn(profile);
  if (intent === "writer" && user.role === "reader") await requestWriterAccess(user.id);
  return NextResponse.redirect(new URL(next, request.url));
}

export function signInFailed(request: NextRequest, reason: string) {
  return NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));
}
