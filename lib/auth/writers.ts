import "server-only";
import { getUserRepository } from "@/lib/users";
import type { User, WriterAccessStatus } from "@/lib/users/types";

/** Accounts that can ask to write: real sign-ins and test applicants, never the shared guest accounts. */
export function canAskToWrite(user: Pick<User, "provider" | "id">): boolean {
  return user.provider === "github" || user.provider === "google" || (user.provider === "dev" && user.id.startsWith("dev-applicant-"));
}

/**
 * Records a request to write, for the admin to approve. Does nothing if the
 * account already asked (whatever the answer): a declined or withdrawn request
 * is only reopened by an admin.
 */
export async function requestWriterAccess(userId: string, now = new Date()): Promise<WriterAccessStatus | null> {
  const repo = getUserRepository();
  const user = await repo.getById(userId);
  if (!user || !canAskToWrite(user)) return null;
  if (user.writer) return user.writer.status;
  await repo.upsert({ ...user, writer: { status: "pending", requestedAt: now.toISOString() } });
  return "pending";
}

export type WriterDecision = Extract<WriterAccessStatus, "approved" | "declined" | "revoked">;

/** An admin's answer: approve, decline, or withdraw access that was approved. */
export async function decideWriterAccess(userId: string, decision: WriterDecision, adminId: string, now = new Date()): Promise<User | null> {
  const repo = getUserRepository();
  const user = await repo.getById(userId);
  if (!user?.writer) return null;
  const updated: User = {
    ...user,
    writer: { ...user.writer, status: decision, decidedAt: now.toISOString(), decidedBy: adminId },
  };
  await repo.upsert(updated);
  return updated;
}

/** Everyone who has asked to write, newest request first. */
export async function listWriterAccounts(): Promise<User[]> {
  const users = await getUserRepository().listWriterAccounts();
  return users.sort((a, b) => (b.writer?.requestedAt ?? "").localeCompare(a.writer?.requestedAt ?? ""));
}
