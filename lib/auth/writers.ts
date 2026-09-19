import "server-only";
import { getUserRepository } from "@/lib/users";
import type { User, WriterAccessStatus } from "@/lib/users/types";
import * as access from "@/lib/users/writer-access";

export { canAskToWrite, type WriterDecision } from "@/lib/users/writer-access";

/** Asks the admin for writer access (see lib/users/writer-access.ts). */
export function requestWriterAccess(userId: string): Promise<WriterAccessStatus | null> {
  return access.requestWriterAccess(getUserRepository(), userId);
}

/** An admin approves, declines (the account becomes a plain reader) or withdraws writer access. */
export function decideWriterAccess(userId: string, decision: access.WriterDecision, adminId: string): Promise<User | null> {
  return access.decideWriterAccess(getUserRepository(), userId, decision, adminId);
}

/** Open requests, approved writers and withdrawn ones, newest request first. */
export function listWriterAccounts(): Promise<User[]> {
  return access.listWriterAccounts(getUserRepository());
}
