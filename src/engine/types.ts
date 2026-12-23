import type { ThemeColorRole } from "./t3code/themePalettes.ts";

export type Mode = "dark" | "light";
export type Palette = Record<ThemeColorRole, string>;

/** Opaque, contrast-checked colours the site itself uses while it wears a theme. */
export type Wear = {
  canvas: string;
  surface: string;
  raised: string;
  line: string;
  text: string;
  muted: string;
  accent: string;
  action: string;
  actionText: string;
};

export type CatalogTheme = {
  slug: string;
  name: string;
  /** GitHub login of the repository owner. */
  author: string;
  /** owner/name, or "t3themes.com" for themes that only have a page there. */
  repo: string;
  url: string;
  about: string;
  stars: number;
  added: string;
  /** SPDX id, or null when the theme is only linked. */
  license: string | null;
  /** True when the JSON is stored here and can be copied. */
  hosted: boolean;
  /** Characters of CSS. 0 means the theme is colours only. */
  css: number;
  animated: boolean;
  calm: boolean;
  art: boolean;
  /** File name of the background image, when the theme ships one. */
  image?: string;
  modes: Partial<Record<Mode, Wear>>;
  /** Position on the colour strip: hue in degrees, or 360+ for greys. */
  hue: number;
};

export type Catalog = {
  updated: string;
  repos: number;
  themes: CatalogTheme[];
};

/** What public/themes/<slug>.json is paired with for previews. */
export type ThemeFile = {
  version: 1;
  id: string;
  name: string;
  appearance: Mode;
  canvas?: string;
  accent?: string;
  colors: Record<string, string>;
  variants?: Partial<Record<Mode, Record<string, string>>>;
  css?: string;
  [extra: string]: unknown;
};
