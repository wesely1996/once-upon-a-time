"use server";

import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/auth/viewer";
import { decideWriterAccess, type WriterDecision } from "@/lib/auth/writers";

const DECISIONS: WriterDecision[] = ["approved", "declined", "revoked"];

/** An admin approves, declines, or withdraws someone's access to the writer's desk. */
export async function decideWriter(formData: FormData): Promise<void> {
  const admin = await assertAdmin();
  const userId = String(formData.get("userId") ?? "");
  const decision = formData.get("decision") as WriterDecision;
  if (!DECISIONS.includes(decision) || userId === admin.id) redirect("/admin/writers");
  const user = await decideWriterAccess(userId, decision, admin.id);
  const params = new URLSearchParams(user ? { done: decision, name: user.name ?? "" } : {});
  redirect(`/admin/writers?${params}`);
}
