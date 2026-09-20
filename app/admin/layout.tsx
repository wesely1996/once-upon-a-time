import type { Metadata } from "next";
import Link from "next/link";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { getWriterOrRedirect } from "@/lib/auth/viewer";
import { listWriterAccounts } from "@/lib/auth/writers";

export const metadata: Metadata = {
  title: { default: "Writer's desk", template: "%s | Writer's desk" },
  robots: { index: false, follow: false },
};

// The desk depends on who is signed in on every request; it's allowed to block.
export const instant = false;

/**
 * Shell for the writer's desk. This check shapes the UI only: every admin page
 * and Server Action checks writer access again itself.
 */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const writer = await getWriterOrRedirect("/admin");
  if (!writer) return <NotAWriter />;
  const isAdmin = writer.role === "admin";
  const waiting = isAdmin ? (await listWriterAccounts()).filter((u) => u.writer?.status === "pending").length : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav aria-label="Writer's desk" className="mb-10 flex flex-wrap items-baseline justify-between gap-4 border-b border-rule pb-4">
        <Link href="/admin" className="font-display text-2xl font-medium hover:text-accent">
          Writer&rsquo;s desk
        </Link>
        <div className="flex items-baseline gap-6">
          <Link href="/admin" className="text-muted hover:text-accent">
            {isAdmin ? "All stories" : "Your stories"}
          </Link>
          {isAdmin && (
            <Link href="/admin/writers" className="text-muted hover:text-accent">
              Writers
              {waiting > 0 && " "}
              {waiting > 0 && (
                <span className="ml-1 rounded-full bg-accent px-2 py-0.5 text-sm font-medium text-bg">
                  {waiting}
                  <span className="sr-only"> {waiting === 1 ? "request" : "requests"} waiting</span>
                </span>
              )}
            </Link>
          )}
          <Link href="/admin/world" className="text-muted hover:text-accent">
            World
          </Link>
          <Link href="/settings/profile" className="text-muted hover:text-accent">
            Your profile
          </Link>
          <Link href="/admin/stories/new" className="rounded-md bg-accent px-4 py-2 font-medium text-bg hover:opacity-90">
            New story
          </Link>
        </div>
      </nav>
      {children}
    </div>
  );
}
