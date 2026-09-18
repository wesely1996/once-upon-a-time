import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Reads the real theme tokens from app/globals.css so the test can't drift from the styles. */
function readThemes(): Record<string, Record<string, string>> {
  const css = readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");
  const themes: Record<string, Record<string, string>> = {};
  for (const [, name, body] of css.matchAll(/\[data-theme="([a-z]+)"\]\s*\{([^}]*)\}/g)) {
    themes[name] = Object.fromEntries([...body.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]));
  }
  return themes;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const themes = readThemes();

describe("theme contrast (WCAG AA)", () => {
  it("defines the paper, sepia and night themes", () => {
    expect(Object.keys(themes).sort()).toEqual(["night", "paper", "sepia"]);
  });

  describe.each(Object.entries(themes))("%s", (_, t) => {
    it.each([
      ["text", "bg", 7],
      ["text", "surface", 7],
      ["muted", "bg", 4.5],
      ["muted", "surface", 4.5],
      ["accent", "bg", 4.5],
      ["accent", "surface", 4.5],
      // Drop capitals are very large text: AA large-text threshold.
      ["rubric", "bg", 3],
    ])("%s on %s ≥ %s:1", (fg, bg, min) => {
      expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(min);
    });
  });
});
