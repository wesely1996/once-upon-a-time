import Link from "next/link";
import { getViewer } from "@/lib/auth/viewer";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** What a signed-in account without writing access sees at the desk, depending on where its request stands. */
export async function NotAWriter() {
  const viewer = await getViewer();
  const user = viewer.kind === "user" ? viewer.user : undefined;
  const writer = user?.writer;
  let heading = "This is the writer’s desk";
  let message: React.ReactNode;

  if (writer?.status === "pending") {
    heading = "Your request to write is waiting";
    message = `You asked on ${dateFormat.format(new Date(writer.requestedAt))}. The site’s admin approves new writers; once you’re approved, the desk opens here. Until then you can read everything in the library.`;
  } else if (writer?.status === "revoked") {
    message = "Your access to the writer’s desk has been withdrawn by the site’s admin. Your stories stay in the library.";
  } else {
    message = "You’re signed in as a reader. Writers join by invitation: if you’d like to write tales of Vermunt, ask the site’s admin for an invite link.";
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-medium">{heading}</h1>
      <div className="mt-4 text-muted">{message}</div>
      <Link href="/stories" className="mt-8 inline-block text-accent underline underline-offset-4">
        Go to the library
      </Link>
    </div>
  );
}
