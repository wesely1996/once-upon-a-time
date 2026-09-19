"use server";

import { redirect } from "next/navigation";
import { DEMO_MEMBER, DEV_ADMIN, DEV_READER, DEV_WRITER, signIn } from "@/lib/auth/accounts";
import { demoMembershipEnabled, devWriterAllowed } from "@/lib/auth/config";
import { landingFor } from "@/lib/auth/oauth";
import { safeReturnPath } from "@/lib/auth/redirects";
import { destroySession } from "@/lib/auth/session";

/** A simulated account with an active membership, for trying premium stories before payments exist. */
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
 * The simulated test accounts (local development and tests only): a reader, an
 * approved writer, or the admin. New test writers join through the invite link.
 */
export async function signInAsTestAccount(formData: FormData) {
  if (!devWriterAllowed()) redirect("/login");
  const account = formData.get("account");
  const user =
    account === "admin"
      ? await signIn({ ...DEV_ADMIN, provider: "dev" })
      : account === "writer"
        ? await signIn({ ...DEV_WRITER, provider: "dev" })
        : await signIn({ ...DEV_READER, provider: "dev" });
  redirect(safeReturnPath(formData.get("next"), landingFor(user.role)));
}

export async function signOut() {
  await destroySession();
  redirect("/");
}
