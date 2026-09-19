"use server";

import { redirect } from "next/navigation";
import { DEMO_MEMBER, DEMO_READER, DEV_ADMIN, DEV_WRITER, signIn } from "@/lib/auth/accounts";
import { demoMembershipEnabled, devWriterAllowed } from "@/lib/auth/config";
import { safeReturnPath } from "@/lib/auth/redirects";
import { destroySession } from "@/lib/auth/session";
import { getViewer } from "@/lib/auth/viewer";
import { requestWriterAccess } from "@/lib/auth/writers";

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
 * writer, the admin, or a brand-new account asking to write.
 */
export async function signInAsTestAccount(formData: FormData) {
  if (!devWriterAllowed()) redirect("/login?error=writer-unavailable");
  const next = safeReturnPath(formData.get("next"), "/admin");
  const account = formData.get("account");
  if (account === "admin") {
    await signIn({ ...DEV_ADMIN, provider: "dev" });
  } else if (account === "applicant") {
    const suffix = crypto.randomUUID().slice(0, 8);
    const user = await signIn({ id: `dev-applicant-${suffix}`, name: `New writer ${suffix}`, email: `${suffix}@dev.local`, provider: "dev" });
    await requestWriterAccess(user.id);
  } else {
    await signIn({ ...DEV_WRITER, provider: "dev" });
  }
  redirect(next);
}

/** A signed-in reader asks to write (from the writer's desk). */
export async function askToWrite() {
  const viewer = await getViewer();
  if (viewer.kind === "anonymous") redirect("/login?next=%2Fadmin");
  await requestWriterAccess(viewer.user.id);
  redirect("/admin");
}

export async function signOut() {
  await destroySession();
  redirect("/");
}
