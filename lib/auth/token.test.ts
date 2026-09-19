import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { SESSION_MAX_AGE_SECONDS, signSession, verifySession, type SessionPayload } from "./token";

const secret = new TextEncoder().encode("x".repeat(32));
const otherSecret = new TextEncoder().encode("y".repeat(32));
const payload: SessionPayload = { userId: "github:1", role: "writer", name: "Nikola", provider: "github", login: "wesely1996" };

describe("session tokens", () => {
  it("round-trips a session", async () => {
    const token = await signSession(payload, secret);
    expect(await verifySession(token, secret)).toEqual(payload);
  });

  it("rejects a token signed with another secret", async () => {
    const token = await signSession(payload, otherSecret);
    expect(await verifySession(token, secret)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const issued = Date.UTC(2026, 0, 1);
    const token = await signSession(payload, secret, issued);
    expect(await verifySession(token, secret, issued + (SESSION_MAX_AGE_SECONDS - 60) * 1000)).not.toBeNull();
    expect(await verifySession(token, secret, issued + (SESSION_MAX_AGE_SECONDS + 60) * 1000)).toBeNull();
  });

  it("rejects tampered and malformed tokens", async () => {
    const token = await signSession({ ...payload, role: "reader" }, secret);
    const [header, body, signature] = token.split(".");
    const forged = JSON.parse(Buffer.from(body, "base64url").toString());
    forged.role = "writer";
    const tampered = [header, Buffer.from(JSON.stringify(forged)).toString("base64url"), signature].join(".");
    expect(await verifySession(tampered, secret)).toBeNull();
    expect(await verifySession("not-a-token", secret)).toBeNull();
  });

  it("rejects tokens with unknown roles or providers, or another issuer", async () => {
    const make = (claims: Record<string, unknown>, issuer = "once-upon-a-time") =>
      new SignJWT(claims).setProtectedHeader({ alg: "HS256" }).setSubject("u").setIssuer(issuer).setExpirationTime("1h").sign(secret);
    expect(await verifySession(await make({ role: "superuser", provider: "demo" }), secret)).toBeNull();
    expect(await verifySession(await make({ role: "reader", provider: "magic" }), secret)).toBeNull();
    expect(await verifySession(await make({ role: "reader", provider: "demo" }, "someone-else"), secret)).toBeNull();
  });
});
