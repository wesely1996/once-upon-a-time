import { z } from "zod";

/**
 * Single source of truth for content shapes. Types in ./types.ts are inferred
 * from these schemas, and every backend (fs today, GitHub/Sheets/DB later)
 * must validate against them on read and write.
 */

export const slugSchema = z
  .string()
  .min(1)
  .max(96)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, digits and single hyphens only");

/** ULID — stable identity for stories; filenames and links use it, never the slug. */
export const storyIdSchema = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, "Must be a ULID");

/** "members": free, but only for signed-in readers. "premium": for members with a subscription. */
export const accessLevelSchema = z.enum(["free", "members", "premium"]);
export const storyStatusSchema = z.enum(["draft", "published", "archived"]);
export const storyLinkKindSchema = z.enum([
  "sequel",
  "prequel",
  "related",
  "same-characters",
  "mentions",
]);

export const coverImageSchema = z.object({
  src: z.string().min(1),
  alt: z.string().min(1, "Cover images need alt text"),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  focalPoint: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).optional(),
  credit: z.string().optional(),
});

export const timelinePositionSchema = z.object({
  eraId: slugSchema,
  year: z.number().int(),
  order: z.number().int().optional(),
  label: z.string().optional(),
});

export const storyLinkSchema = z.object({
  targetId: storyIdSchema,
  kind: storyLinkKindSchema,
  note: z.string().optional(),
});

export const storySchema = z.object({
  id: storyIdSchema,
  slug: slugSchema,
  title: z.string().min(1).max(200),
  subtitle: z.string().max(300).optional(),
  excerpt: z.string().max(600),
  cover: coverImageSchema.optional(),
  timeline: timelinePositionSchema,
  regionId: slugSchema,
  links: z.array(storyLinkSchema),
  tags: z.array(z.string()).optional(),
  access: accessLevelSchema,
  teaserParagraphs: z.number().int().min(0).max(20).optional(),
  status: storyStatusSchema,
  /** The writer's account id. Only they (and admins) can edit the story. */
  authorId: z.string().min(1).max(200).optional(),
  /** Their name as shown in the byline, kept from when the story was written. */
  authorName: z.string().min(1).max(120).optional(),
  publishedAt: z.iso.datetime().optional(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  wordCount: z.number().int().nonnegative(),
  readingMinutes: z.number().int().nonnegative(),
});

export const storiesFileSchema = z.array(storySchema);

/**
 * What the World holds. More kinds can follow (items, houses, beasts); each one
 * is a tab under /world and needs nothing but an entry here and a label.
 */
export const worldEntryKindSchema = z.enum(["character", "location"]);

/** A person, place or thing of Vermunt: the world behind the stories. */
export const worldEntrySchema = z.object({
  id: storyIdSchema,
  kind: worldEntryKindSchema,
  /** Unique across the whole World, so @mentions can name an entry on their own. */
  slug: slugSchema,
  name: z.string().min(1).max(120),
  /** One line, shown in lists and when something links here. */
  summary: z.string().max(300).optional(),
  image: coverImageSchema.optional(),
  /** Where in Vermunt: the region a place sits in, or a person belongs to. */
  regionId: slugSchema.optional(),
  tags: z.array(z.string()).optional(),
  status: storyStatusSchema,
  authorId: z.string().min(1).max(200).optional(),
  authorName: z.string().min(1).max(120).optional(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const worldFileSchema = z.array(worldEntrySchema);

export const regionSchema = z.object({
  id: slugSchema,
  slug: slugSchema,
  name: z.string().min(1),
  description: z.string().optional(),
  parentId: slugSchema.nullable().optional(),
  color: z.string().optional(),
});

export const regionsFileSchema = z.array(regionSchema);

export const eraSchema = z.object({
  id: slugSchema,
  name: z.string().min(1),
  description: z.string().optional(),
  startYear: z.number().int(),
  endYear: z.number().int().nullable(),
  order: z.number().int(),
});

export const timelineFileSchema = z.object({
  calendarName: z.string().min(1),
  yearSuffix: z.string().optional(),
  eras: z.array(eraSchema),
});

/**
 * A map is the author's artwork plus clickable areas drawn over it, in the
 * image's own pixel coordinates. The world map has no regionId; a detail map
 * (e.g. Zarkatal's provinces) names the region it zooms into.
 */
export const regionMapSchema = z.object({
  id: slugSchema,
  title: z.string().min(1),
  regionId: slugSchema.optional(),
  image: z.object({
    src: z.string().min(1),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }),
  regions: z.array(
    z.object({
      regionId: slugSchema,
      /** Clickable area (SVG path). Invisible: the artwork shows the real borders. */
      path: z.string().min(1),
      /** Where the region's name appears on hover, and its story count. */
      labelAt: z.tuple([z.number(), z.number()]),
    }),
  ),
});

export const mapsFileSchema = z.array(regionMapSchema);
