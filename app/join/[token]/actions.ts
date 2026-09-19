"use server";

import type { Route } from "next";
import { redirect } from "next/navigation";
import { signIn } from "@/lib/auth/accounts";
import { devWriterAllowed } from "@/lib/auth/config";
import { getViewer } from "@/lib/auth/viewer";
import { isWriterInvite, requestWriterAccessWithInvite } from "@/lib/auth/writers";

const joinPage = (token: string) => `/join/${encodeURIComponent(token)}` as Route;

/** A signed-in reader who opened the invite link sends their request. */
export async function joinWithThisAccount(formData: FormData) {
  const token = String(formData.get("invite") ?? "");
  const viewer = await getViewer();
  if (viewer.kind === "anonymous") redirect(joinPage(token));
  const status = await requestWriterAccessWithInvite(viewer.user.id, token);
  redirect(status ? "/admin" : joinPage(token));
}

/** Local development and tests only: a brand-new test account joins through the invite. */
export async function joinAsTestApplicant(formData: FormData) {
  const token = String(formData.get("invite") ?? "");
  if (!devWriterAllowed() || !(await isWriterInvite(token))) redirect(joinPage(token));
  const suffix = crypto.randomUUID().slice(0, 8);
  const user = await signIn({ id: `dev-applicant-${suffix}`, name: `New writer ${suffix}`, email: `${suffix}@dev.local`, provider: "dev" });
  await requestWriterAccessWithInvite(user.id, token);
  redirect("/admin");
}
