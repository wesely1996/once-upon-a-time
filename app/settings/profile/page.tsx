import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile/profile-form";
import { getViewer } from "@/lib/auth/viewer";
import { publicProfileOf } from "@/lib/users/profiles";

export const metadata: Metadata = { title: "Your profile", robots: { index: false, follow: false } };
// Depends on who is signed in.
export const instant = false;

export default async function ProfileSettingsPage({ searchParams }: PageProps<"/settings/profile">) {
  const [viewer, query] = await Promise.all([getViewer(), searchParams]);
  if (viewer.kind === "anonymous") redirect("/login?next=%2Fsettings%2Fprofile");
  const profile = publicProfileOf(viewer.user);

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-4xl font-medium">Your profile</h1>
      <p className="mt-3 max-w-prose text-muted">
        This is what readers see of you: the name on your tales, your alias, and anything you&rsquo;d like to say about
        yourself.
      </p>
      {query.saved && (
        <p role="status" className="mt-6 border-l-4 border-accent bg-surface px-4 py-3">
          Profile saved.{" "}
          {profile.alias && (
            <Link href={`/profiles/${profile.alias}`} className="text-accent underline underline-offset-4">
              See your profile
            </Link>
          )}
        </p>
      )}
      <ProfileForm profile={profile} />
      <p className="mt-10 border-t border-rule pt-6 text-sm text-muted">
        Looking for themes and type size?{" "}
        <Link href="/settings" className="text-accent underline underline-offset-4">
          Reading settings
        </Link>{" "}
        are set per device.
      </p>
    </div>
  );
}
