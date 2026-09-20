"use client";

import Image from "next/image";
import Link from "next/link";
import { startTransition, useActionState, useId, useState } from "react";
import { saveWorldEntry } from "@/app/admin/world/actions";
import { initialWorldFormState } from "@/lib/admin/world-form";
import type { Region, WorldEntry, WorldEntryKind } from "@/lib/content";
import { WORLD_KINDS, worldKindOf } from "@/lib/content/world";
import { slugify } from "@/lib/content/write";

const inputClass =
  "block w-full rounded-md border border-rule bg-surface px-3 py-2 text-ink aria-invalid:border-rubric focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent";

interface WorldEntryFormProps {
  entry?: WorldEntry;
  body?: string;
  regions: Region[];
  /** The kind a new entry starts as. */
  defaultKind?: WorldEntryKind;
}

/** Writes one character, place or thing of the World. */
export function WorldEntryForm({ entry, body = "", regions, defaultKind = "character" }: WorldEntryFormProps) {
  const [state, formAction, pending] = useActionState(saveWorldEntry, initialWorldFormState);
  const ids = { name: useId(), slug: useId(), summary: useId(), body: useId(), image: useId(), alt: useId() };
  const errors = state.fieldErrors ?? {};
  const value = (name: string, fallback: string | undefined = "") => state.values?.[name] ?? fallback ?? "";

  const [kind, setKind] = useState<WorldEntryKind>(entry?.kind ?? defaultKind);
  const [name, setName] = useState(entry?.name ?? "");
  const [slug, setSlug] = useState(entry?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(entry));
  const [text, setText] = useState(body);
  const [status, setStatus] = useState(entry?.status ?? "draft");
  const [regionId, setRegionId] = useState(entry?.regionId ?? "");

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        // Dispatch the action ourselves: React resets a form after its action
        // runs, and that reset clears controlled <select>s.
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]"
      noValidate
    >
      <input type="hidden" name="entryId" value={entry?.id ?? ""} />
      <input type="hidden" name="expectedUpdatedAt" value={entry?.updatedAt ?? ""} />
      <input type="hidden" name="existingImage" value={entry?.image ? JSON.stringify(entry.image) : ""} />

      {state.status === "error" && state.message && (
        <p role="alert" className="border-l-4 border-rubric bg-surface px-4 py-3 lg:col-span-2">
          {state.message}
        </p>
      )}

      <div className="space-y-6">
        <div>
          <label htmlFor={ids.name} className="block font-medium">
            Name
          </label>
          <input
            id={ids.name}
            name="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (!slugEdited) setSlug(slugify(event.target.value));
            }}
            aria-invalid={Boolean(errors.name)}
            className={`${inputClass} mt-2 font-display text-2xl`}
            required
          />
          {errors.name && <p className="mt-1 text-sm text-rubric">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor={ids.summary} className="block font-medium">
            In one line
          </label>
          <p className="mt-1 text-sm text-muted">Shown in lists and wherever a story points here.</p>
          <input id={ids.summary} name="summary" defaultValue={value("summary", entry?.summary)} className={`${inputClass} mt-2`} />
          {errors.summary && <p className="mt-1 text-sm text-rubric">{errors.summary}</p>}
        </div>

        <div>
          <label htmlFor={ids.body} className="block font-medium">
            The full account
          </label>
          <p className="mt-1 text-sm text-muted">Markdown. Separate paragraphs with a blank line.</p>
          <textarea
            id={ids.body}
            name="body"
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={18}
            className={`${inputClass} mt-2 font-reading text-[1.0625rem] leading-relaxed`}
            spellCheck
          />
          {errors.body && <p className="mt-1 text-sm text-rubric">{errors.body}</p>}
        </div>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <div>
          <label htmlFor="kind" className="block font-medium">
            Kind
          </label>
          <select
            id="kind"
            name="kind"
            value={kind}
            onChange={(event) => setKind(event.target.value as WorldEntryKind)}
            className={`${inputClass} mt-2`}
          >
            {WORLD_KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.title.replace(/s$/, "")}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={ids.slug} className="block font-medium">
            Address
          </label>
          <input
            id={ids.slug}
            name="slug"
            value={slug}
            onChange={(event) => {
              setSlugEdited(true);
              setSlug(slugify(event.target.value));
            }}
            aria-invalid={Boolean(errors.slug)}
            className={`${inputClass} mt-2 font-mono text-sm`}
          />
          <p className="mt-1 text-sm text-muted">
            /world/{worldKindOf(kind).path}/{slug || "…"} · written as @{slug || "…"} in a story
          </p>
          {errors.slug && <p className="mt-1 text-sm text-rubric">{errors.slug}</p>}
        </div>

        <div>
          <label htmlFor="status" className="block font-medium">
            Status
          </label>
          <select
            id="status"
            name="status"
            value={status}
            onChange={(event) => setStatus(event.target.value as WorldEntry["status"])}
            className={`${inputClass} mt-2`}
          >
            <option value="draft">Draft (only writers can see it)</option>
            <option value="published">Published</option>
            <option value="archived">Archived (hidden, kept)</option>
          </select>
        </div>

        <div>
          <label htmlFor="regionId" className="block font-medium">
            Region
          </label>
          <select
            id="regionId"
            name="regionId"
            value={regionId}
            onChange={(event) => setRegionId(event.target.value)}
            aria-invalid={Boolean(errors.regionId)}
            className={`${inputClass} mt-2`}
          >
            <option value="">Nowhere in particular</option>
            {regions.map((region) => (
              <option key={region.id} value={region.id}>
                {region.name}
              </option>
            ))}
          </select>
          {errors.regionId && <p className="mt-1 text-sm text-rubric">{errors.regionId}</p>}
        </div>

        <div>
          <label htmlFor={ids.image} className="block font-medium">
            {entry?.image ? "Replace picture" : "Picture"}
          </label>
          <p className="mt-1 text-sm text-muted">Optional. JPEG, PNG or WebP, at least 300 pixels square.</p>
          {entry?.image && (
            <Image
              src={entry.image.src}
              alt={entry.image.alt}
              width={64}
              height={64}
              className="mt-2 size-16 rounded-sm object-cover"
            />
          )}
          <input id={ids.image} type="file" name="image" accept="image/jpeg,image/png,image/webp" className="mt-2 text-sm" />
          {errors.image && <p className="mt-1 text-sm text-rubric">{errors.image}</p>}
          <label htmlFor={ids.alt} className="mt-3 block text-sm font-medium">
            Describe the picture
          </label>
          <input id={ids.alt} name="imageAlt" defaultValue={value("imageAlt", entry?.image?.alt)} className={`${inputClass} mt-1`} />
          {errors.imageAlt && <p className="mt-1 text-sm text-rubric">{errors.imageAlt}</p>}
          {entry?.image && (
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input type="checkbox" name="removeImage" /> Remove the picture
            </label>
          )}
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-accent px-5 py-2.5 font-medium text-bg hover:opacity-90 disabled:opacity-60"
          >
            {pending ? "Saving…" : status === "published" ? "Publish" : "Save"}
          </button>
          {entry && entry.status === "published" && (
            <Link href={`/world/${worldKindOf(entry.kind).path}/${entry.slug}`} className="text-sm text-accent underline underline-offset-4">
              View on the site
            </Link>
          )}
        </div>
      </aside>
    </form>
  );
}
