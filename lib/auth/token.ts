import { jwtVerify, SignJWT } from "jose";
import type { Role } from "@/lib/users/types";

/** How the session was created; writer checks re-validate against this on every request. */
export type SessionProvider = "demo" | "dev" | "github" | "google";

export interface SessionPayload {
  userId: string;
  role: Role;
  name: string;
  provider: SessionProvider;
  /** GitHub login, kept so the admin list can be re-checked per request. */
  login?: string;
}

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
const ISSUER = "once-upon-a-time";

/** Signed (HS256), not encrypted: the payload holds nothing secret. */
export async function signSession(payload: SessionPayload, secret: Uint8Array, now = Date.now()): Promise<string> {
  return new SignJWT({ role: payload.role, name: payload.name, provider: payload.provider, login: payload.login })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuer(ISSUER)
    .setIssuedAt(Math.floor(now / 1000))
    .setExpirationTime(Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS)
    .sign(secret);
}

/** Returns null for anything that isn't a valid, unexpired session we issued. */
export async function verifySession(token: string, secret: Uint8Array, now = Date.now()): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: ISSUER,
      algorithms: ["HS256"],
      currentDate: new Date(now),
    });
    const { sub, role, name, provider, login } = payload;
    if (typeof sub !== "string" || (role !== "reader" && role !== "writer" && role !== "admin")) return null;
    if (provider !== "demo" && provider !== "dev" && provider !== "github" && provider !== "google") return null;
    return {
      userId: sub,
      role,
      name: typeof name === "string" ? name : "Reader",
      provider,
      login: typeof login === "string" ? login : undefined,
    };
  } catch {
    return null;
  }
}
