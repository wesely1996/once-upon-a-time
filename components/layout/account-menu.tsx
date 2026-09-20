import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { ReaderSettingsSync } from "@/components/reader-settings/reader-settings-sync";
import { getViewer } from "@/lib/auth/viewer";

/** Reads the session, so it renders inside <Suspense> in the header; the rest of the page stays static. */
export async function AccountMenu() {
  const viewer = await getViewer();

  if (viewer.kind === "anonymous") {
    return (
      <Link href="/login" className="text-muted hover:text-accent">
        Sign in
      </Link>
    );
  }

  const isWriter = viewer.entitlements.has("write:stories");
  return (
    <div className="flex items-center gap-5 sm:gap-7">
      <ReaderSettingsSync />
      {isWriter && (
        <Link href="/admin" className="text-muted hover:text-accent">
          Writer&rsquo;s desk
        </Link>
      )}
      <Link href="/settings/profile" className="hidden text-muted hover:text-accent sm:inline">
        Your profile
      </Link>
      <form action={signOut} className="flex items-baseline gap-2">
        <span className="hidden text-sm text-muted md:inline">{viewer.user.name}</span>
        <button type="submit" className="text-muted underline-offset-4 hover:text-accent hover:underline">
          Sign out
        </button>
      </form>
    </div>
  );
}
