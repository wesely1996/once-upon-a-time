"use client";

import Image from "next/image";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { saveStory } from "@/app/admin/actions";
import { initialStoryFormState } from "@/lib/admin/story-form";
import type { AccessLevel, Region, Story, StoryLink, StoryLinkKind, StoryStatus, Timeline } from "@/lib/content";
import { linkKindLabels } from "@/lib/content/links";
import { slugify } from "@/lib/content/write";

interface StoryFormProps {
  story?: Story;
  body?: string;
  regions: Region[];
  timeline: Timeline;
  /** Other stories that can be linked to. */
  stories: Pick<Story, "id" | "title" | "status">[];
  /** Admins only: who the story can be credited to, and the default for a story without an author. */
  authors?: { id: string; name: string }[];
  defaultAuthorId?: string;
}

const LINK_KINDS = Object.keys(linkKindLabels) as StoryLinkKind[];
const KIND_NAMES: Record<StoryLinkKind, string> = {
  sequel: "Sequel (continues in)",
  prequel: "Prequel (follows)",
  related: "Related",
  "same-characters": "Same characters",
  mentions: "Mentions",
};

/**
 * Next keeps visited pages alive but hidden (React <Activity>), so a form keeps
 * its state across navigations. That's right for an abandoned draft, wrong
 * after a successful save: "New story" would reopen with the last story in it.
 * Remount the form with a fresh key once a saved form is hidden.
 */
export function StoryForm(props: StoryFormProps) {
  const [generation, setGeneration] = useState(0);
  return <StoryFormFields key={generation} {...props} onSavedAndHidden={() => setGeneration((g) => g + 1)} />;
}

function StoryFormFields({
  story,
  body = "",
  regions,
  timeline,
  stories,
  authors,
  defaultAuthorId,
  onSavedAndHidden,
}: StoryFormProps & { onSavedAndHidden: () => void }) {
  const [state, formAction, pending] = useActionState(saveStory, initialStoryFormState);
  // True from submit until an error comes back; a save that succeeds navigates away.
  const submitted = useRef(false);
  useEffect(() => {
    if (state.status === "error") submitted.current = false;
  }, [state]);
  const onHidden = useRef(onSavedAndHidden);
  useLayoutEffect(() => {
    onHidden.current = onSavedAndHidden;
  });
  useLayoutEffect(
    () => () => {
      if (submitted.current) onHidden.current();
    },
    [],
  );
  const errors = state.fieldErrors ?? {};
  const value = (name: string, fallback: string | number | undefined = "") => state.values?.[name] ?? String(fallback ?? "");

  // Controlled fields: the ones the form reacts to, and the long text a failed save must never lose.
  const [title, setTitle] = useState(story?.title ?? "");
  const [slug, setSlug] = useState(story?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(story));
  const [text, setText] = useState(body);
  const [status, setStatus] = useState<StoryStatus>(story?.status ?? "draft");
  const [access, setAccess] = useState(story?.access ?? "free");
  const [eraId, setEraId] = useState(story?.timeline.eraId ?? "");
  const [regionId, setRegionId] = useState(story?.regionId ?? "");
  const [links, setLinks] = useState<StoryLink[]>(story?.links ?? []);
  const [dirty, setDirty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const save = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", save);
    return () => window.removeEventListener("keydown", save);
  }, []);

  const words = text.split(/\s+/).filter(Boolean).length;
  const wasPublished = story?.status === "published";
  const saveLabel =
    status === "published" ? (wasPublished ? "Save changes" : "Publish") : status === "archived" ? "Archive" : wasPublished ? "Unpublish and save" : "Save draft";

  return (
    <form
      ref={formRef}
      action={formAction}
      onChange={() => setDirty(true)}
      onSubmit={(event) => {
        // Dispatch the action ourselves instead of letting React submit the form:
        // React resets a form after its action runs, and that reset clears
        // controlled <select>s. A failed save must leave every field as it was.
        event.preventDefault();
        setDirty(false);
        submitted.current = true;
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]"
      noValidate
    >
      {/* Not name="id": that would clobber form.id (the form's own id) in the DOM. */}
      <input type="hidden" name="storyId" value={story?.id ?? ""} />
      <input type="hidden" name="expectedUpdatedAt" value={story?.updatedAt ?? ""} />
      <input type="hidden" name="links" value={JSON.stringify(links)} />
      <input type="hidden" name="existingCover" value={story?.cover ? JSON.stringify(story.cover) : ""} />

      {state.status === "error" && state.message && (
        <p role="alert" className="border-l-4 border-rubric bg-surface px-4 py-3 lg:col-span-2">
          {state.message}
        </p>
      )}

      <div className="space-y-6">
        <Field label="Title" name="title" error={errors.title}>
          {(props) => (
            <input
              {...props}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slugEdited) setSlug(slugify(e.target.value));
              }}
              className={`${inputClass} font-display text-3xl`}
              required
            />
          )}
        </Field>

        <Field label="Subtitle" name="subtitle" error={errors.subtitle} hint="Optional. One line under the title.">
          {(props) => <input {...props} defaultValue={value("subtitle", story?.subtitle)} className={`${inputClass} italic`} />}
        </Field>

        <Field
          label="Story"
          name="body"
          error={errors.body}
          hint={`Markdown. Separate paragraphs with a blank line. ${words.toLocaleString("en")} ${words === 1 ? "word" : "words"}.`}
        >
          {(props) => (
            <textarea
              {...props}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={24}
              className={`${inputClass} font-reading text-[1.0625rem] leading-relaxed`}
              spellCheck
            />
          )}
        </Field>

        <Field
          label="Excerpt"
          name="excerpt"
          error={errors.excerpt}
          hint="Shown on library cards. Leave blank to use the first paragraph."
        >
          {(props) => <textarea {...props} rows={3} defaultValue={value("excerpt", story?.excerpt)} className={inputClass} />}
        </Field>
      </div>

      <aside className="space-y-8 lg:sticky lg:top-6 lg:self-start">
        <Section title="Publishing">
          <Field label="Status" name="status" error={errors.status}>
            {(props) => (
              <select {...props} value={status} onChange={(e) => setStatus(e.target.value as StoryStatus)} className={inputClass}>
                <option value="draft">Draft (only writers can see it)</option>
                <option value="published">Published</option>
                <option value="archived">Archived (hidden, kept)</option>
              </select>
            )}
          </Field>
          <Field label="Access" name="access" error={errors.access}>
            {(props) => (
              <select {...props} value={access} onChange={(e) => setAccess(e.target.value as AccessLevel)} className={inputClass}>
                <option value="free">Free for everyone</option>
                <option value="members">Free, with an account</option>
                <option value="premium">Premium (members only)</option>
              </select>
            )}
          </Field>
          {authors && (
            <Field label="Written by" name="authorId" error={errors.authorId} hint="Only the writer and admins can edit it.">
              {(props) => (
                <select {...props} defaultValue={value("authorId", story?.authorId ?? defaultAuthorId)} className={inputClass}>
                  {authors.map((author) => (
                    <option key={author.id} value={author.id}>
                      {author.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )}
          {access !== "free" && (
            <Field label="Free preview" name="teaserParagraphs" error={errors.teaserParagraphs} hint="Paragraphs anyone can read before the gate.">
              {(props) => (
                <input {...props} type="number" min={0} max={20} defaultValue={value("teaserParagraphs", story?.teaserParagraphs ?? 3)} className={inputClass} />
              )}
            </Field>
          )}
        </Section>

        <Section title="When and where">
          <Field label="Era" name="eraId" error={errors["timeline.eraId"]}>
            {(props) => (
              <select {...props} value={eraId} onChange={(e) => setEraId(e.target.value)} className={inputClass}>
                <option value="">Choose an era</option>
                {[...timeline.eras]
                  .sort((a, b) => a.order - b.order)
                  .map((era) => (
                    <option key={era.id} value={era.id}>
                      {era.name}
                    </option>
                  ))}
              </select>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Year (${timeline.yearSuffix ?? ""})`} name="year" error={errors["timeline.year"]}>
              {(props) => <input {...props} type="number" inputMode="numeric" defaultValue={value("year", story?.timeline.year)} className={inputClass} />}
            </Field>
            <Field label="Order" name="order" error={errors["timeline.order"]} hint="Same-year tie-break.">
              {(props) => <input {...props} type="number" defaultValue={value("order", story?.timeline.order)} className={inputClass} />}
            </Field>
          </div>
          <Field label="Date label" name="label" error={errors["timeline.label"]} hint={`Optional, e.g. "Late winter, 1247 AS".`}>
            {(props) => <input {...props} defaultValue={value("label", story?.timeline.label)} className={inputClass} />}
          </Field>
          <Field label="Region" name="regionId" error={errors.regionId}>
            {(props) => (
              <select {...props} value={regionId} onChange={(e) => setRegionId(e.target.value)} className={inputClass}>
                <option value="">Choose a region</option>
                {regions.map((region) => (
                  <option key={region.id} value={region.id}>
                    {region.parentId ? `  ${region.name}` : region.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </Section>

        <Section title="Connected tales">
          <LinkEditor links={links} onChange={(next) => (setLinks(next), setDirty(true))} stories={stories.filter((s) => s.id !== story?.id)} />
          {errors.links && <p className="text-sm text-rubric">{errors.links}</p>}
          <Field label="Tags" name="tags" error={errors.tags} hint="Comma-separated, e.g. ilse-marrow, fog.">
            {(props) => <input {...props} defaultValue={value("tags", story?.tags?.join(", "))} className={inputClass} />}
          </Field>
        </Section>

        <Section title="Cover">
          {story?.cover && (
            <div className="flex items-start gap-3">
              <Image src={story.cover.src} alt={story.cover.alt} width={64} height={96} className="aspect-[2/3] w-16 rounded-sm object-cover" />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="removeCover" /> Remove this cover
              </label>
            </div>
          )}
          <Field label={story?.cover ? "Replace image" : "Image"} name="cover" error={errors.cover} hint="JPEG, PNG or WebP, up to 3 MB. Portrait works best.">
            {(props) => <input {...props} type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm" />}
          </Field>
          <Field label="Description" name="coverAlt" error={errors.coverAlt} hint="What the image shows, for readers who can't see it.">
            {(props) => <input {...props} defaultValue={value("coverAlt", story?.cover?.alt)} className={inputClass} />}
          </Field>
          <Field label="Credit" name="coverCredit" error={errors.coverCredit}>
            {(props) => <input {...props} defaultValue={value("coverCredit", story?.cover?.credit)} className={inputClass} />}
          </Field>
        </Section>

        <Section title="Address">
          <Field label="Web address" name="slug" error={errors.slug} hint={`/stories/${slug || "…"}`}>
            {(props) => (
              <input
                {...props}
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setSlugEdited(true);
                }}
                className={`${inputClass} font-mono text-sm`}
                autoCapitalize="off"
                spellCheck={false}
              />
            )}
          </Field>
          {wasPublished && slug !== story?.slug && (
            <p className="text-sm text-rubric">Changing the address breaks links people may have saved.</p>
          )}
        </Section>

        <div className="flex flex-wrap items-center gap-4 border-t border-rule pt-6">
          <SaveButton label={saveLabel} pending={pending} />
          {story && (
            <Link href={`/admin/stories/${story.id}/preview`} className="text-muted underline underline-offset-4 hover:text-accent">
              Preview
            </Link>
          )}
        </div>
        <p className="text-xs text-muted">Tip: Ctrl+S (⌘S) saves.</p>
      </aside>
    </form>
  );
}

const inputClass =
  "block w-full rounded-md border border-rule bg-surface px-3 py-2 text-ink aria-invalid:border-rubric focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 font-display text-lg font-medium">{title}</legend>
      {children}
    </fieldset>
  );
}

interface ControlProps {
  id: string;
  name: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

function Field({
  label,
  name,
  error,
  hint,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  children: (props: ControlProps) => React.ReactNode;
}) {
  const id = useId();
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children({ id, name, "aria-invalid": error ? true : undefined, "aria-describedby": described })}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-rubric">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

function SaveButton({ label, pending }: { label: string; pending: boolean }) {
  return (
    <button type="submit" disabled={pending} className="rounded-md bg-accent px-5 py-2.5 font-medium text-bg hover:opacity-90 disabled:opacity-60">
      {pending ? "Saving…" : label}
    </button>
  );
}

function LinkEditor({
  links,
  onChange,
  stories,
}: {
  links: StoryLink[];
  onChange: (links: StoryLink[]) => void;
  stories: Pick<Story, "id" | "title" | "status">[];
}) {
  const [target, setTarget] = useState("");
  const [kind, setKind] = useState<StoryLinkKind>("related");
  const titleOf = (id: string) => stories.find((s) => s.id === id)?.title ?? "A story that no longer exists";
  const available = stories.filter((s) => !links.some((l) => l.targetId === s.id));
  const pickerId = useId();

  return (
    <div className="space-y-3">
      {links.length > 0 && (
        <ul className="space-y-2">
          {links.map((link, index) => (
            <li key={link.targetId} className="rounded-md border border-rule bg-surface p-2.5">
              <p className="font-display leading-snug">{titleOf(link.targetId)}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <select
                  aria-label={`How "${titleOf(link.targetId)}" is connected`}
                  value={link.kind}
                  onChange={(e) => onChange(links.map((l, i) => (i === index ? { ...l, kind: e.target.value as StoryLinkKind } : l)))}
                  className="min-w-0 flex-1 rounded border border-rule bg-bg px-2 py-1 text-sm"
                >
                  {LINK_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {KIND_NAMES[k]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onChange(links.filter((_, i) => i !== index))}
                  className="text-sm text-muted underline underline-offset-4 hover:text-rubric"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {available.length > 0 ? (
        <div className="space-y-2">
          <label htmlFor={pickerId} className="block text-sm font-medium">
            Link another story
          </label>
          <select id={pickerId} value={target} onChange={(e) => setTarget(e.target.value)} className={inputClass}>
            <option value="">Choose a story</option>
            {available.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
                {s.status !== "published" ? ` (${s.status})` : ""}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <select aria-label="Connection" value={kind} onChange={(e) => setKind(e.target.value as StoryLinkKind)} className={`${inputClass} min-w-0 flex-1`}>
              {LINK_KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_NAMES[k]}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!target}
              onClick={() => {
                onChange([...links, { targetId: target, kind }]);
                setTarget("");
              }}
              className="rounded-md border border-accent px-3 text-sm text-accent hover:bg-accent hover:text-bg disabled:opacity-50"
            >
              Add
            </button>
          </div>
        </div>
      ) : (
        links.length === 0 && <p className="text-sm text-muted">There are no other stories to link yet.</p>
      )}
    </div>
  );
}
