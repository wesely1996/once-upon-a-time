import type { Metadata } from "next";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { getWriterOrRedirect } from "@/lib/auth/viewer";
import { listWriterAccounts } from "@/lib/auth/writers";
import { getDeskContent } from "@/lib/content/backend";
import type { User } from "@/lib/users/types";
import { decideWriter } from "./actions";

export const metadata: Metadata = { title: "Writers" };
export const instant = false;

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const date = (iso?: string) => (iso ? dateFormat.format(new Date(iso)) : "");

const DONE: Record<string, (name: string) => string> = {
  approved: (name) => `${name} can now write. They'll find the desk open next time they visit.`,
  declined: (name) => `${name}'s request was declined.`,
  revoked: (name) => `${name} can no longer write. Their stories stay in the library.`,
};

function account(user: User) {
  if (user.provider === "github") return `GitHub, @${user.login ?? "unknown"}`;
  if (user.provider === "google") return `Google, ${user.email || "no email shared"}`;
  return "Test account";
}

function Decide({ user, decision, label, quiet = false }: { user: User; decision: string; label: string; quiet?: boolean }) {
  return (
    <form action={decideWriter}>
      <input type="hidden" name="userId" value={user.id} />
      <input type="hidden" name="decision" value={decision} />
      <button
        type="submit"
        aria-label={`${label}: ${user.name ?? user.id}`}
        className={
          quiet
            ? "text-sm text-muted underline underline-offset-4 hover:text-rubric"
            : "rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-bg hover:opacity-90"
        }
      >
        {label}
      </button>
    </form>
  );
}

/** The admin's list of everyone who asked to write, and the decisions on them. */
export default async function WritersPage({ searchParams }: PageProps<"/admin/writers">) {
  const me = await getWriterOrRedirect("/admin/writers");
  if (!me) return <NotAWriter />;
  if (me.role !== "admin") {
    return <p className="py-16 text-center text-muted">Only the site&rsquo;s admin can see who writes here.</p>;
  }

  const [accounts, stories, query] = await Promise.all([
    listWriterAccounts(),
    getDeskContent().stories.list({ status: "any" }),
    searchParams,
  ]);
  const storyCount = (id: string) => stories.filter((s) => s.authorId === id).length;
  const pending = accounts.filter((u) => u.writer?.status === "pending");
  const approved = accounts.filter((u) => u.writer?.status === "approved");
  const closed = accounts.filter((u) => u.writer?.status === "declined" || u.writer?.status === "revoked");
  const done = typeof query.done === "string" ? DONE[query.done]?.(typeof query.name === "string" && query.name ? query.name : "The writer") : undefined;

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-3xl font-medium">Writers</h1>
      <p className="mt-2 text-muted">
        Anyone can ask to write by signing in as a writer. Nobody can write until you approve them, and each writer can
        edit only their own stories.
      </p>
      {done && (
        <p role="status" className="mt-6 border-l-4 border-accent bg-surface px-4 py-3">
          {done}
        </p>
      )}

      <section aria-labelledby="pending-heading" className="mt-10">
        <h2 id="pending-heading" className="font-display text-xl font-medium">
          Waiting for you
        </h2>
        {pending.length === 0 ? (
          <p className="mt-2 text-muted">No requests right now.</p>
        ) : (
          <ul className="mt-4 divide-y divide-rule border-y border-rule">
            {pending.map((user) => (
              <li key={user.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <p>
                  <span className="font-medium">{user.name}</span>
                  <span className="block text-sm text-muted">
                    {account(user)}. Asked on {date(user.writer?.requestedAt)}.
                  </span>
                </p>
                <div className="flex items-center gap-4">
                  <Decide user={user} decision="approved" label="Approve" />
                  <Decide user={user} decision="declined" label="Decline" quiet />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="approved-heading" className="mt-12">
        <h2 id="approved-heading" className="font-display text-xl font-medium">
          Writers
        </h2>
        {approved.length === 0 ? (
          <p className="mt-2 text-muted">You haven&rsquo;t approved anyone yet. You can always write yourself.</p>
        ) : (
          <ul className="mt-4 divide-y divide-rule border-y border-rule">
            {approved.map((user) => {
              const count = storyCount(user.id);
              return (
                <li key={user.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <p>
                    <span className="font-medium">{user.name}</span>
                    <span className="block text-sm text-muted">
                      {account(user)}. Writing since {date(user.writer?.decidedAt)}, {count} {count === 1 ? "story" : "stories"}.
                    </span>
                  </p>
                  <Decide user={user} decision="revoked" label="Withdraw access" quiet />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {closed.length > 0 && (
        <section aria-labelledby="closed-heading" className="mt-12">
          <h2 id="closed-heading" className="font-display text-xl font-medium">
            Declined or withdrawn
          </h2>
          <ul className="mt-4 divide-y divide-rule border-y border-rule">
            {closed.map((user) => (
              <li key={user.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <p>
                  <span className="font-medium">{user.name}</span>
                  <span className="block text-sm text-muted">
                    {account(user)}. {user.writer?.status === "declined" ? "Declined" : "Access withdrawn"} on{" "}
                    {date(user.writer?.decidedAt)}.
                  </span>
                </p>
                <Decide user={user} decision="approved" label="Approve" quiet />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
