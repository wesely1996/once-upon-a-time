import {
  Alegreya,
  Alegreya_SC,
  Alegreya_Sans,
  Atkinson_Hyperlegible_Next,
  EB_Garamond,
  Literata,
  Source_Serif_4,
} from "next/font/google";

/* Identity: Alegreya (titles), Alegreya Sans (interface), Alegreya SC (map lettering). */
const alegreya = Alegreya({ subsets: ["latin"], variable: "--font-alegreya", display: "swap" });
const alegreyaSans = Alegreya_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  style: ["normal", "italic"],
  variable: "--font-alegreya-sans",
  display: "swap",
});
const alegreyaSc = Alegreya_SC({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-alegreya-sc",
  display: "swap",
});

/* Reading faces. Literata is the default and preloaded; the alternatives are
   only fetched by the browser once a reader picks them. */
const literata = Literata({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-literata", display: "swap" });
const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-source-serif",
  display: "swap",
  preload: false,
});
const ebGaramond = EB_Garamond({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-eb-garamond",
  display: "swap",
  preload: false,
});
const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-atkinson",
  display: "swap",
  preload: false,
  // next/font has no metrics for this family yet; skip the generated fallback.
  adjustFontFallback: false,
});

export const fontVariables = [alegreya, alegreyaSans, alegreyaSc, literata, sourceSerif, ebGaramond, atkinson]
  .map((font) => font.variable)
  .join(" ");
