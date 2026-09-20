import { z } from "zod";
import { coverImageSchema, slugSchema, storyIdSchema, worldEntryKindSchema } from "@/lib/content/schema";
import type { CoverImage } from "@/lib/content/types";
import type { WorldEntryDraft } from "@/lib/content/world";
import { slugify, type FieldError } from "@/lib/content/write";

/** What the World form sends back after a failed save, so nothing typed is lost. */
export interface WorldFormState {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
}

export const initialWorldFormState: WorldFormState = { status: "idle" };

const text = (max: number) => z.string().trim().max(max);

const formSchema = z.object({
  entryId: z.preprocess((v) => (v === "" ? undefined : v), storyIdSchema.optional()),
  expectedUpdatedAt: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
  kind: worldEntryKindSchema,
  name: text(120).min(1, "Give it a name."),
  slug: slugSchema.or(z.literal("").transform(() => "")),
  summary: text(300),
  regionId: text(96),
  status: z.enum(["draft", "published", "archived"]),
  tags: z.string().transform((raw) => [...new Set(raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 20)),
  body: z.string(),
  imageAlt: text(300),
  imageCredit: text(200),
  removeImage: z.preprocess((v) => v === "on", z.boolean()),
  existingImage: z.string().transform((raw) => (raw ? coverImageSchema.safeParse(JSON.parse(raw)).data : undefined)),
});

export type ParsedWorldForm =
  | {
      ok: true;
      id?: string;
      expectedUpdatedAt?: string;
      draft: Omit<WorldEntryDraft, "image">;
      body: string;
      image: { alt: string; credit?: string; remove: boolean; existing?: CoverImage; file?: File };
    }
  | { ok: false; errors: FieldError[] };

export function parseWorldForm(formData: FormData): ParsedWorldForm {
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
      errors: parsed.error.issues.map((issue) => ({ field: String(issue.path[0] ?? "form"), message: issue.message })),
    };
  }

  const v = parsed.data;
  const file = formData.get("image");
  return {
    ok: true,
    id: v.entryId,
    expectedUpdatedAt: v.expectedUpdatedAt,
    body: v.body.replace(/\r\n/g, "\n"),
    draft: {
      kind: v.kind,
      name: v.name,
      // A blank address is made from the name.
      slug: v.slug || slugify(v.name),
      summary: v.summary || undefined,
      regionId: v.regionId || undefined,
      tags: v.tags,
      status: v.status,
    },
    image: {
      alt: v.imageAlt,
      credit: v.imageCredit || undefined,
      remove: v.removeImage,
      existing: v.existingImage,
      file: file instanceof File && file.size > 0 ? file : undefined,
    },
  };
}

export function worldFormError(formData: FormData, errors: FieldError[], message?: string): WorldFormState {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) if (typeof value === "string") values[key] = value;
  return {
    status: "error",
    message: message ?? errors.find((e) => e.field === "form")?.message,
    fieldErrors: Object.fromEntries(errors.filter((e) => e.field !== "form").map((e) => [e.field, e.message])),
    values,
  };
}
