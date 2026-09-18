import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { applyReaderSettings, sanitizeReaderSettings } from "./dom";
import { READER_SETTINGS_STORAGE_KEY } from "./options";
import { prePaintScript } from "./pre-paint-script";

type FakeRoot = { dataset: Record<string, string>; style: { colorScheme?: string } };
const fakeRoot = (): FakeRoot => ({ dataset: {}, style: {} });

/** Runs the inline script against a fake DOM and returns what it wrote to <html>. */
function runScript(stored: string | null, prefersDark: boolean): FakeRoot {
  const root = fakeRoot();
  runInNewContext(prePaintScript, {
    document: { documentElement: root },
    localStorage: { getItem: (key: string) => (key === READER_SETTINGS_STORAGE_KEY ? stored : null) },
    window: { matchMedia: () => ({ matches: prefersDark }) },
    JSON,
    String,
  });
  return root;
}

function runTs(stored: string | null, prefersDark: boolean): FakeRoot {
  const root = fakeRoot();
  let raw: unknown = {};
  try {
    raw = JSON.parse(stored ?? "{}");
  } catch {}
  applyReaderSettings(root as unknown as HTMLElement, sanitizeReaderSettings(raw), prefersDark);
  return root;
}

const cases: [string, string | null, boolean][] = [
  ["nothing stored, light device", null, false],
  ["nothing stored, dark device", null, true],
  ["explicit sepia on a dark device", JSON.stringify({ theme: "sepia", fontId: "eb-garamond", fontSize: 5 }), true],
  ["full settings", JSON.stringify({ theme: "night", fontId: "atkinson", fontSize: 1, lineHeight: "loose", margins: "wide", textAlign: "justify" }), false],
  ["invalid values", JSON.stringify({ theme: "neon", fontId: "comic-sans", fontSize: 99, lineHeight: 3 }), false],
  ["corrupt JSON", "{not json", true],
  ["JSON null", "null", false],
];

describe("pre-paint script", () => {
  it.each(cases)("matches the TypeScript implementation: %s", (_, stored, dark) => {
    expect(runScript(stored, dark)).toEqual(runTs(stored, dark));
  });

  it("follows the device scheme when the theme is automatic", () => {
    expect(runScript(null, true).dataset.theme).toBe("night");
    expect(runScript(null, false).dataset.theme).toBe("paper");
    expect(runScript(null, true).style.colorScheme).toBe("dark");
  });
});

describe("sanitizeReaderSettings", () => {
  it("keeps valid values and replaces invalid ones with defaults", () => {
    expect(sanitizeReaderSettings({ fontSize: 6, fontId: "nope", margins: "wide" })).toMatchObject({
      fontSize: 6,
      fontId: "literata",
      margins: "wide",
    });
  });
});
