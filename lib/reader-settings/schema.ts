import { z } from "zod";

export const themeIdSchema = z.enum(["paper", "sepia", "night"]);
export const fontIdSchema = z.enum(["literata", "source-serif", "eb-garamond", "atkinson"]);

export const readerSettingsSchema = z.object({
  version: z.literal(1),
  theme: themeIdSchema,
  fontId: fontIdSchema,
  fontSize: z.number().int().min(1).max(6),
  lineHeight: z.enum(["snug", "normal", "relaxed", "loose"]),
  margins: z.enum(["narrow", "normal", "wide"]),
  textAlign: z.enum(["left", "justify"]),
});

export type ThemeId = z.infer<typeof themeIdSchema>;
export type FontId = z.infer<typeof fontIdSchema>;
export type ReaderSettings = z.infer<typeof readerSettingsSchema>;

/** Book-like defaults: Literata ~19px, relaxed leading, ~66ch measure. */
export const defaultReaderSettings: ReaderSettings = {
  version: 1,
  theme: "paper",
  fontId: "literata",
  fontSize: 3,
  lineHeight: "relaxed",
  margins: "normal",
  textAlign: "left",
};
