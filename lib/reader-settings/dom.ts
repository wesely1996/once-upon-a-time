import { defaultReaderSettings, type ReaderSettings, type ThemeId } from "./schema";

/**
 * Allowed values per setting. Shared by the TypeScript sanitiser and the
 * inline pre-paint script (which can't import modules), so both accept
 * exactly the same inputs. Kept free of zod so it stays tiny in the client.
 */
export const allowedReaderValues = {
  theme: ["system", "paper", "sepia", "night"],
  fontId: ["literata", "source-serif", "eb-garamond", "atkinson"],
  fontSize: [1, 2, 3, 4, 5, 6],
  lineHeight: ["snug", "normal", "relaxed", "loose"],
  margins: ["narrow", "normal", "wide"],
  textAlign: ["left", "justify"],
} as const satisfies { [K in Exclude<keyof ReaderSettings, "version">]: readonly ReaderSettings[K][] };

type SettingKey = keyof typeof allowedReaderValues;

/** Untrusted (e.g. localStorage) → valid settings; unknown or missing values fall back to defaults. */
export function sanitizeReaderSettings(raw: unknown): ReaderSettings {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const pick = <K extends SettingKey>(key: K): ReaderSettings[K] => {
    const allowed = allowedReaderValues[key] as readonly unknown[];
    return (allowed.includes(source[key]) ? source[key] : defaultReaderSettings[key]) as ReaderSettings[K];
  };
  return {
    version: 1,
    theme: pick("theme"),
    fontId: pick("fontId"),
    fontSize: pick("fontSize"),
    lineHeight: pick("lineHeight"),
    margins: pick("margins"),
    textAlign: pick("textAlign"),
  };
}

export function resolveTheme(settings: ReaderSettings, prefersDark: boolean): ThemeId {
  if (settings.theme !== "system") return settings.theme;
  return prefersDark ? "night" : "paper";
}

/** Writes settings onto <html> as data-* attributes; CSS does the rest. */
export function applyReaderSettings(root: HTMLElement, settings: ReaderSettings, prefersDark: boolean) {
  const theme = resolveTheme(settings, prefersDark);
  root.dataset.theme = theme;
  root.dataset.font = settings.fontId;
  root.dataset.size = String(settings.fontSize);
  root.dataset.leading = settings.lineHeight;
  root.dataset.margins = settings.margins;
  root.dataset.align = settings.textAlign;
  root.style.colorScheme = theme === "night" ? "dark" : "light";
}
