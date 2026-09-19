import type { User, UserRepository, WriterAccessStatus } from "./types";

/** Accounts that can ask to write: real sign-ins and test applicants, never the shared guest accounts. */
export function canAskToWrite(user: Pick<User, "provider" | "id">): boolean {
  return user.provider === "github" || user.provider === "google" || (user.provider === "dev" && user.id.startsWith("dev-applicant-"));
}

/**
 * Records a request to write, for an admin to approve. An open request or an
 * approved writer stays as it is; withdrawn access is only restored by an admin.
 * ("declined" is from before declining turned the account back into a plain
 * reader; such an account can ask again.)
 */
export async function requestWriterAccess(repo: UserRepository, userId: string, now = new Date()): Promise<WriterAccessStatus | null> {
  const user = await repo.getById(userId);
  if (!user || !canAskToWrite(user)) return null;
  if (user.writer && user.writer.status !== "declined") return user.writer.status;
  await repo.upsert({ ...user, writer: { status: "pending", requestedAt: now.toISOString() } });
  return "pending";
}

export type WriterDecision = "approved" | "declined" | "revoked";

/**
 * An admin's answer. Approving makes the account a writer; withdrawing
 * ("revoked") keeps it on record so it can be restored. Declining drops the
 * request: the account is a plain reader again, as if it had never asked.
 */
export async function decideWriterAccess(
  repo: UserRepository,
  userId: string,
  decision: WriterDecision,
  adminId: string,
  now = new Date(),
): Promise<User | null> {
  const user = await repo.getById(userId);
  if (!user?.writer) return null;
  if (decision === "declined") {
    return repo.upsert({ ...user, writer: undefined, role: "reader" });
  }
  return repo.upsert({ ...user, writer: { ...user.writer, status: decision, decidedAt: now.toISOString(), decidedBy: adminId } });
}

/** Accounts with an open request, approved writers and withdrawn ones, newest request first. */
export async function listWriterAccounts(repo: UserRepository): Promise<User[]> {
  const users = (await repo.listWriterAccounts()).filter((u) => u.writer && u.writer.status !== "declined");
  return users.sort((a, b) => (b.writer?.requestedAt ?? "").localeCompare(a.writer?.requestedAt ?? ""));
}
