import type { FontId, ReaderSettings, ThemePreference } from "./schema";

/**
 * Option registries for the reading settings. Labels are what readers see;
 * values map to data-* attributes on <html>, styled in app/globals.css.
 * Adding a theme or font = add it to the schema enum, here, and in CSS.
 */

export const themeOptions: { id: ThemePreference; label: string }[] = [
  { id: "system", label: "Auto" },
  { id: "paper", label: "Paper" },
  { id: "sepia", label: "Sepia" },
  { id: "night", label: "Night" },
];

export const fontOptions: { id: FontId; label: string; note: string }[] = [
  { id: "literata", label: "Literata", note: "Made for long reading on screens" },
  { id: "source-serif", label: "Source Serif", note: "Crisp and even" },
  { id: "eb-garamond", label: "Garamond", note: "Classic book typography" },
  { id: "atkinson", label: "Atkinson", note: "Designed for legibility" },
];

/** Font size steps in px. Default step 3. */
export const fontSizes = [16, 17.5, 19, 21, 23.5, 26] as const;

export const lineHeightOptions: { id: ReaderSettings["lineHeight"]; label: string; value: number }[] = [
  { id: "snug", label: "Snug", value: 1.45 },
  { id: "normal", label: "Normal", value: 1.55 },
  { id: "relaxed", label: "Relaxed", value: 1.7 },
  { id: "loose", label: "Loose", value: 1.9 },
];

/** Margins control the measure (line length) of the reading column. */
export const marginOptions: { id: ReaderSettings["margins"]; label: string; measure: string }[] = [
  { id: "narrow", label: "Narrow", measure: "74ch" },
  { id: "normal", label: "Normal", measure: "66ch" },
  { id: "wide", label: "Wide", measure: "56ch" },
];

export const alignOptions: { id: ReaderSettings["textAlign"]; label: string }[] = [
  { id: "left", label: "Ragged" },
  { id: "justify", label: "Justified" },
];

export const READER_SETTINGS_STORAGE_KEY = "vermunt:reader-settings";
