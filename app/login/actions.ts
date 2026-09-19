"use server";

import { redirect } from "next/navigation";
import { DEMO_MEMBER, DEMO_READER, DEV_WRITER, signIn } from "@/lib/auth/accounts";
import { demoMembershipEnabled, devWriterAllowed, githubOAuth } from "@/lib/auth/config";
import { safeReturnPath } from "@/lib/auth/redirects";
import { destroySession } from "@/lib/auth/session";

export async function enterAsReader(formData: FormData) {
  await signIn({ ...DEMO_READER, role: "reader", provider: "demo" });
  redirect(safeReturnPath(formData.get("next"), "/stories"));
}

export async function tryMembership(formData: FormData) {
  // Checked here, not only by hiding the button: actions are public endpoints.
  if (!demoMembershipEnabled()) redirect("/login");
  await signIn({
    ...DEMO_MEMBER,
    role: "reader",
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

export async function signInAsWriter(formData: FormData) {
  const next = safeReturnPath(formData.get("next"), "/admin");
  if (devWriterAllowed()) {
    await signIn({ ...DEV_WRITER, role: "writer", provider: "dev" });
    redirect(next);
  }
  if (githubOAuth()) {
    redirect(`/auth/github?next=${encodeURIComponent(next)}`);
  }
  redirect(`/login?error=writer-unavailable&next=${encodeURIComponent(next)}`);
}

export async function signOut() {
  await destroySession();
  redirect("/");
}
