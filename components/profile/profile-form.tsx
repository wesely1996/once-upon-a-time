"use client";

import Image from "next/image";
import { useActionState, useId, useState } from "react";
import { saveOwnProfile } from "@/app/settings/profile/actions";
import { initialProfileFormState } from "@/lib/users/profile-form";
import { MAX_BIO, normalizeAlias, type PublicProfile } from "@/lib/users/profiles";

const inputClass =
  "block w-full rounded-md border border-rule bg-surface px-3 py-2 text-ink aria-invalid:border-rubric focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent";

/** The account's own profile: the name and alias readers see, a few words, and a portrait. */
export function ProfileForm({ profile }: { profile: PublicProfile }) {
  const [state, formAction, pending] = useActionState(saveOwnProfile, initialProfileFormState);
  const [alias, setAlias] = useState(state.values?.alias ?? profile.alias ?? "");
  const ids = { alias: useId(), name: useId(), bio: useId(), portrait: useId() };
  const value = (name: string, fallback = "") => state.values?.[name] ?? fallback;
  const error = (field: string) => (state.status === "error" && state.field === field ? state.message : undefined);

  return (
    <form action={formAction} className="mt-10 space-y-6">
      {state.status === "error" && !state.field && (
        <p role="alert" className="border-l-4 border-rubric bg-surface px-4 py-3">
          {state.message}
        </p>
      )}

      <div>
        <label htmlFor={ids.name} className="block font-medium">
          Name
        </label>
        <p className="mt-1 text-sm text-muted">Shown on your tales and at the top of your profile.</p>
        <input
          id={ids.name}
          name="displayName"
          defaultValue={value("displayName", profile.name)}
          required
          aria-invalid={Boolean(error("displayName"))}
          className={`${inputClass} mt-2`}
        />
        {error("displayName") && <p className="mt-1 text-sm text-rubric">{error("displayName")}</p>}
      </div>

      <div>
        <label htmlFor={ids.alias} className="block font-medium">
          Alias
        </label>
        <p className="mt-1 text-sm text-muted">
          Your pen name in the address of your profile, and how others link to you. Letters, digits and hyphens.
        </p>
        <div className="mt-2 flex items-baseline gap-2">
          <span aria-hidden className="text-muted">
            @
          </span>
          <input
            id={ids.alias}
            name="alias"
            value={alias}
            onChange={(event) => setAlias(normalizeAlias(event.target.value))}
            required
            aria-invalid={Boolean(error("alias"))}
            className={inputClass}
          />
        </div>
        <p className="mt-1 text-sm text-muted">{alias ? `Your profile: /profiles/${alias}` : "Choose an alias to get a profile page."}</p>
        {error("alias") && <p className="mt-1 text-sm text-rubric">{error("alias")}</p>}
      </div>

      <div>
        <label htmlFor={ids.bio} className="block font-medium">
          About you
        </label>
        <p className="mt-1 text-sm text-muted">Optional. A few lines readers see on your profile.</p>
        <textarea
          id={ids.bio}
          name="bio"
          rows={4}
          maxLength={MAX_BIO}
          defaultValue={value("bio", profile.bio ?? "")}
          aria-invalid={Boolean(error("bio"))}
          className={`${inputClass} mt-2`}
        />
        {error("bio") && <p className="mt-1 text-sm text-rubric">{error("bio")}</p>}
      </div>

      <div>
        <label htmlFor={ids.portrait} className="block font-medium">
          Portrait
        </label>
        <p className="mt-1 text-sm text-muted">Optional. JPEG, PNG or WebP, at least 96 pixels square.</p>
        <div className="mt-2 flex items-center gap-4">
          {profile.image && (
            <Image src={profile.image} alt="" width={64} height={64} className="size-16 rounded-full object-cover" unoptimized />
          )}
          <input id={ids.portrait} type="file" name="portrait" accept="image/jpeg,image/png,image/webp" className="text-sm" />
        </div>
        {error("portrait") && <p className="mt-1 text-sm text-rubric">{error("portrait")}</p>}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-accent px-5 py-2.5 font-medium text-bg hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
