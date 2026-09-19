"use server";

import { redirect } from "next/navigation";
import { DEMO_MEMBER, DEMO_READER, DEV_ADMIN, DEV_WRITER, signIn } from "@/lib/auth/accounts";
import { demoMembershipEnabled, devWriterAllowed } from "@/lib/auth/config";
import { safeReturnPath } from "@/lib/auth/redirects";
import { destroySession } from "@/lib/auth/session";


export async function enterAsReader(formData: FormData) {
  await signIn({ ...DEMO_READER, provider: "demo" });
  redirect(safeReturnPath(formData.get("next"), "/stories"));
}

export async function tryMembership(formData: FormData) {
  // Checked here, not only by hiding the button: actions are public endpoints.
  if (!demoMembershipEnabled()) redirect("/login");
  await signIn({
    ...DEMO_MEMBER,
    provider: "demo",
    subscription: {
      plan: "premium",
      status: "active",
      provider: "demo",
      customerId: "demo",
      currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
    },
  });
  redirect(safeReturnPath(formData.get("next"), "/stories"));
}

/**
 * The simulated test accounts (local development and tests only): an approved
 * writer, or the admin. New test writers join through the invite link instead.
 */
export async function signInAsTestAccount(formData: FormData) {
  if (!devWriterAllowed()) redirect("/login?error=writer-unavailable");
  const next = safeReturnPath(formData.get("next"), "/admin");
  if (formData.get("account") === "admin") await signIn({ ...DEV_ADMIN, provider: "dev" });
  else await signIn({ ...DEV_WRITER, provider: "dev" });
  redirect(next);
}

export async function signOut() {
  await destroySession();
  redirect("/");
}
