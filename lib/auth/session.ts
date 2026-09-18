import "server-only";
import { cookies } from "next/headers";
import { sessionSecret } from "./config";
import { SESSION_MAX_AGE_SECONDS, signSession, verifySession, type SessionPayload } from "./token";

const COOKIE_NAME = "vermunt_session";

export async function createSession(payload: SessionPayload) {
  const token = await signSession(payload, sessionSecret());
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function readSession(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySession(token, sessionSecret());
}

export async function destroySession() {
  (await cookies()).delete(COOKIE_NAME);
}
