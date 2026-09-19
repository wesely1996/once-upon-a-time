import "server-only";
import { getUserRepository } from "@/lib/users";
import type { User, WriterAccessStatus } from "@/lib/users/types";
import * as access from "@/lib/users/writer-access";

export { canAskToWrite, type WriterDecision } from "@/lib/users/writer-access";

/**
 * Asks the admin for writer access, which new writers can only do through the
 * admin's invite link: without the current invite secret, nothing is filed.
 */
export async function requestWriterAccessWithInvite(userId: string, invite: string | null | undefined): Promise<WriterAccessStatus | null> {
  const repo = getUserRepository();
  if (!(await access.isWriterInvite(repo, invite))) return null;
  return access.requestWriterAccess(repo, userId);
}

/** An admin approves, declines (the account becomes a plain reader) or withdraws writer access. */
export function decideWriterAccess(userId: string, decision: access.WriterDecision, adminId: string): Promise<User | null> {
  return access.decideWriterAccess(getUserRepository(), userId, decision, adminId);
}

/** Open requests, approved writers and withdrawn ones, newest request first. */
export function listWriterAccounts(): Promise<User[]> {
  return access.listWriterAccounts(getUserRepository());
}

/** The invite secret for the admin's link (made on first use), and replacing it. */
export const currentWriterInvite = () => access.currentWriterInvite(getUserRepository());
export const replaceWriterInvite = () => access.replaceWriterInvite(getUserRepository());
export const isWriterInvite = (token: string | null | undefined) => access.isWriterInvite(getUserRepository(), token);
