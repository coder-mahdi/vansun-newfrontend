import { Fredoka, Lato, Playfair_Display } from "next/font/google";

/**
 * Self-hosted Google fonts (next/font). The old `@import url(fonts.googleapis…)` in SCSS was dropped
 * by the CSS build, so these fonts never loaded on the live site.
 * Exposed as CSS variables used by `src/styles/base/_fonts.scss` and the shop.
 */
export const fontSerif = Playfair_Display({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--vs-font-serif",
  display: "swap",
});

export const fontSans = Lato({
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  style: ["normal", "italic"],
  variable: "--vs-font-sans",
  display: "swap",
});

/** Only for the playful Tattnix promo button on the home hero. */
export const fontFredoka = Fredoka({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--vs-font-fredoka",
  display: "swap",
});

export const fontVariables = `${fontSerif.variable} ${fontSans.variable} ${fontFredoka.variable}`;
