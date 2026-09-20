import { z } from "zod";
import { coverImageSchema, slugSchema, storyIdSchema, storyLinkSchema } from "@/lib/content/schema";
import type { CoverImage } from "@/lib/content/types";
import { slugify, type FieldError, type StoryDraft } from "@/lib/content/write";

/** What the story form sends back after a failed save, so the form can show errors and keep the text. */
export interface StoryFormState {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Submitted values, used to refill the form after React resets it. */
  values?: Record<string, string>;
}

export const initialStoryFormState: StoryFormState = { status: "idle" };

const text = (max: number) => z.string().trim().max(max);
const optionalInt = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v === null || v === undefined ? undefined : Number(v)), z.number().int().min(min).max(max).optional());

const formSchema = z.object({
  storyId: z.preprocess((v) => (v === "" ? undefined : v), storyIdSchema.optional()),
  expectedUpdatedAt: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
  title: text(200).min(1, "Give the story a title."),
  slug: slugSchema.or(z.literal("").transform(() => "")),
  subtitle: text(300),
  excerpt: text(600),
  status: z.enum(["draft", "published", "archived"]),
  access: z.enum(["free", "members", "premium"]),
  teaserParagraphs: optionalInt(0, 20),
  eraId: z.string().min(1, "Choose an era."),
  year: z.preprocess((v) => (v === "" ? Number.NaN : Number(v)), z.number({ error: "Enter the in-world year as a whole number." }).int("Enter a whole year.")),
  order: optionalInt(-1000, 1000),
  label: text(80),
  regionId: z.string().min(1, "Choose a region."),
  links: z.string().transform((raw, ctx) => {
    try {
      return z.array(storyLinkSchema).parse(raw ? JSON.parse(raw) : []);
    } catch {
      ctx.addIssue({ code: "custom", message: "The linked stories couldn't be read. Reload and try again." });
      return z.NEVER;
    }
  }),
  tags: z.string().transform((raw) =>
    [...new Set(raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 20),
  ),
  body: z.string().refine((b) => b.trim().length > 0, "Write the story before saving."),
  coverAlt: text(300),
  coverCredit: text(200),
  removeCover: z.preprocess((v) => v === "on", z.boolean()),
  existingCover: z.string().transform((raw) => (raw ? coverImageSchema.safeParse(JSON.parse(raw)).data : undefined)),
});

const FIELD_FOR: Record<string, string> = { year: "timeline.year", eraId: "timeline.eraId", order: "timeline.order", label: "timeline.label" };

export type ParsedStoryForm =
  | {
      ok: true;
      id?: string;
      expectedUpdatedAt?: string;
      draft: Omit<StoryDraft, "cover">;
      body: string;
      cover: { alt: string; credit?: string; remove: boolean; existing?: CoverImage; file?: File };
    }
  | { ok: false; errors: FieldError[] };

export function parseStoryForm(formData: FormData): ParsedStoryForm {
  const input = Object.fromEntries(
    Object.keys(formSchema.shape).map((key) => {
      const value = formData.get(key);
      return [key, typeof value === "string" ? value : ""];
    }),
  );
  const parsed = formSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => {
        const key = String(issue.path[0] ?? "form");
        return { field: FIELD_FOR[key] ?? key, message: issue.message };
      }),
    };
  }

  const v = parsed.data;
  const file = formData.get("cover");
  return {
    ok: true,
    id: v.storyId,
    expectedUpdatedAt: v.expectedUpdatedAt,
    body: v.body.replace(/\r\n/g, "\n"),
    draft: {
      title: v.title,
      // A blank address is generated from the title.
      slug: v.slug || slugify(v.title),
      subtitle: v.subtitle || undefined,
      excerpt: v.excerpt || undefined,
      status: v.status,
      access: v.access,
      teaserParagraphs: v.teaserParagraphs,
      timeline: { eraId: v.eraId, year: v.year, order: v.order, label: v.label || undefined },
      regionId: v.regionId,
      links: v.links,
      tags: v.tags,
    },
    cover: {
      alt: v.coverAlt,
      credit: v.coverCredit || undefined,
      remove: v.removeCover,
      existing: v.existingCover,
      file: file instanceof File && file.size > 0 ? file : undefined,
    },
  };
}

/** Error state for the form: messages keyed by field, plus the submitted text to refill it. */
export function storyFormError(formData: FormData, errors: FieldError[], message?: string): StoryFormState {
  const values: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (typeof value === "string") values[key] = value;
  });
  const fieldErrors: Record<string, string> = {};
  for (const error of errors) fieldErrors[error.field] ??= error.message;
  const count = Object.keys(fieldErrors).length;
  return {
    status: "error",
    message: message ?? (count === 1 ? "One thing needs fixing before this can be saved." : `${count} things need fixing before this can be saved.`),
    fieldErrors,
    values,
  };
}

/** Capitalised JSX tags used in an MDX body, e.g. ["Aside", "StoryLink"]. */
export function mdxComponentNames(body: string): string[] {
  const withoutCode = body.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  return [...new Set([...withoutCode.matchAll(/<([A-Z][A-Za-z0-9.]*)/g)].map((m) => m[1]))];
}
