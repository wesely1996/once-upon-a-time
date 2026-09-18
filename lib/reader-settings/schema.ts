import { z } from "zod";

export const themeIdSchema = z.enum(["paper", "sepia", "night"]);
/** What the reader picked; "system" follows the device's light/dark preference. */
export const themePreferenceSchema = z.enum(["system", ...themeIdSchema.options]);
export const fontIdSchema = z.enum(["literata", "source-serif", "eb-garamond", "atkinson"]);
export const lineHeightSchema = z.enum(["snug", "normal", "relaxed", "loose"]);
export const marginsSchema = z.enum(["narrow", "normal", "wide"]);
export const textAlignSchema = z.enum(["left", "justify"]);

export const readerSettingsSchema = z.object({
  version: z.literal(1),
  theme: themePreferenceSchema,
  fontId: fontIdSchema,
  fontSize: z.number().int().min(1).max(6),
  lineHeight: lineHeightSchema,
  margins: marginsSchema,
  textAlign: textAlignSchema,
});

export type ThemeId = z.infer<typeof themeIdSchema>;
export type ThemePreference = z.infer<typeof themePreferenceSchema>;
export type FontId = z.infer<typeof fontIdSchema>;
export type ReaderSettings = z.infer<typeof readerSettingsSchema>;

/** Book-like defaults: Literata ~19px, relaxed leading, ~66ch measure, theme follows the device. */
export const defaultReaderSettings: ReaderSettings = {
  version: 1,
  theme: "system",
  fontId: "literata",
  fontSize: 3,
  lineHeight: "relaxed",
  margins: "normal",
  textAlign: "left",
};
