import type { Catalog, CatalogTheme, Mode, Palette, ThemeFile, Wear } from "../engine/types.ts";
import catalogUrl from "../data/catalog.json?url";
import { fileUrl } from "./config.ts";

export let catalog: Catalog = { updated: "", repos: 0, themes: [] };
const bySlug = new Map<string, CatalogTheme>();

export async function loadCatalog() {
  const response = await fetch(catalogUrl);
  if (!response.ok) throw new Error(`The catalog did not load (${response.status}).`);
  catalog = (await response.json()) as Catalog;
  for (const theme of catalog.themes) bySlug.set(theme.slug, theme);
}

export const findTheme = (slug: string | null | undefined) =>
  slug ? bySlug.get(slug) : undefined;

export const other = (mode: Mode): Mode => (mode === "dark" ? "light" : "dark");
export const modeFor = (theme: CatalogTheme, wanted: Mode): Mode =>
  theme.modes[wanted] ? wanted : other(wanted);
export const wearOf = (theme: CatalogTheme, wanted: Mode): Wear =>
  theme.modes[modeFor(theme, wanted)]!;

const strips = new Map<Mode, CatalogTheme[]>();
/** Themes that can be worn in this mode, in rainbow order. */
export function strip(mode: Mode): CatalogTheme[] {
  let list = strips.get(mode);
  if (!list) {
    list = catalog.themes
      .filter((theme) => theme.hosted && theme.modes[mode])
      .sort((a, b) => a.hue - b.hue || a.slug.localeCompare(b.slug));
    strips.set(mode, list);
  }
  return list;
}

export type LoadedTheme = {
  file: ThemeFile;
  text: string;
  palettes: Partial<Record<Mode, Palette>>;
};
const loaded = new Map<string, Promise<LoadedTheme>>();
const settled = new Map<string, LoadedTheme>();
export const loadedNow = (slug: string) => settled.get(slug);

export function loadTheme(slug: string): Promise<LoadedTheme> {
  let promise = loaded.get(slug);
  if (!promise) {
    promise = (async () => {
      const [response, { resolvePalettes }] = await Promise.all([
        fetch(fileUrl(`${slug}.json`)),
        import("../engine/resolve.ts"),
      ]);
      if (!response.ok) throw new Error(`The theme file did not load (${response.status}).`);
      const text = await response.text();
      const file = JSON.parse(text) as ThemeFile;
      const theme = { file, text, palettes: resolvePalettes(file) };
      settled.set(slug, theme);
      return theme;
    })();
    promise.catch(() => loaded.delete(slug));
    loaded.set(slug, promise);
  }
  return promise;
}

/** Stand-in for the full palette while someone is still dragging along the strip. */
export function roughPalette(w: Wear): Palette {
  return {
    canvas: w.canvas, chrome: w.canvas, toolbar: w.canvas, toolbarForeground: w.text,
    toolbarBorder: w.line, toolbarControl: w.raised, toolbarControlForeground: w.text,
    toolbarControlHover: w.raised, surface: w.surface, surfaceRaised: w.raised,
    surfaceOverlay: w.raised, text: w.text, textMuted: w.muted, border: w.line, input: w.line,
    focus: w.accent, accent: w.accent, accentForeground: w.canvas, secondary: w.raised,
    secondaryForeground: w.text, muted: w.raised, mutedForeground: w.muted, placeholder: w.muted,
    secondaryLabel: w.muted, iconMuted: w.muted, error: "#ef4444", errorForeground: "#f87171",
    errorSurface: w.raised, warning: "#f59e0b", warningForeground: "#d97706",
    warningSurface: w.raised, update: w.accent, updateForeground: w.accent,
    updateSurface: w.raised, accentSurface: w.raised, accentSurfaceForeground: w.text,
    messageSurface: w.raised, messageForeground: w.text, messageAction: w.action,
    messageActionForeground: w.actionText, messageActionHover: w.action, codeBackground: w.surface,
    codeForeground: w.text, searchMatchBackground: w.accent, searchMatchForeground: w.canvas,
    searchMatchActiveBackground: w.action, searchMatchActiveForeground: w.actionText,
    sidebar: w.surface, sidebarForeground: w.text, sidebarMutedForeground: w.muted,
    sidebarControlSurface: w.raised, sidebarRowHover: w.raised, sidebarRowActive: w.raised,
    sidebarRowSelected: w.raised, sidebarBorder: w.line, terminalBackground: w.canvas,
    terminalForeground: w.text, terminalCursor: w.accent, terminalSelection: w.raised,
    terminalScrollbar: w.line, terminalScrollbarHover: w.muted,
  };
}

const rgb = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
/** "Redmean" distance: cheap, and close enough to how far apart two colours look. */
export function colorDistance(a: string, b: string): number {
  const [r1, g1, b1] = rgb(a) as [number, number, number];
  const [r2, g2, b2] = rgb(b) as [number, number, number];
  const mean = (r1 + r2) / 2;
  return Math.sqrt(
    (2 + mean / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - mean) / 256) * (b1 - b2) ** 2,
  );
}

const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
};
/** Text colour for a painted area: the theme's own background if it reads well, else black or white. */
export const inkOn = (paint: string, wish: string) =>
  contrast(paint, wish) >= 4.5 ? wish : contrast(paint, "#000000") >= contrast(paint, "#ffffff") ? "#000000" : "#ffffff";

export function similar(theme: CatalogTheme, mode: Mode, count: number): CatalogTheme[] {
  const mine = wearOf(theme, mode);
  const shownAs = modeFor(theme, mode);
  const perRepo = new Map<string, number>();
  return catalog.themes
    .filter((t) => t.hosted && t.slug !== theme.slug && t.modes[shownAs])
    .map((t) => {
      const w = t.modes[shownAs]!;
      return {
        t,
        d: colorDistance(w.canvas, mine.canvas) * 1.4 + colorDistance(w.accent, mine.accent) + colorDistance(w.action, mine.action) * 0.6,
      };
    })
    .sort((a, b) => a.d - b.d)
    .filter(({ t }) => {
      const seen = perRepo.get(t.repo) ?? 0;
      perRepo.set(t.repo, seen + 1);
      return seen < 2;
    })
    .slice(0, count)
    .map(({ t }) => t);
}

export type Sort = "popular" | "new" | "color" | "name";
export type Style = "animated" | "art" | "plain" | "both";
export type Query = { text: string; styles: Style[]; sort: Sort; links: boolean };

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
export const hexIn = (text: string) => {
  const match = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(text.trim());
  // Three-letter words such as "bad" are hex too, so short forms need the #.
  if (!match || (match[1]!.length === 3 && !text.trim().startsWith("#"))) return null;
  const hex = match[1]!.toLowerCase();
  return `#${hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex}`;
};

export function search(query: Query, mode: Mode): CatalogTheme[] {
  const color = hexIn(query.text);
  const words = color ? [] : query.text.toLowerCase().split(/\s+/).filter(Boolean);
  const list = catalog.themes.filter((t) => {
    if (!t.modes[mode] || (!query.links && !t.hosted)) return false;
    if (query.styles.includes("animated") && !t.animated) return false;
    if (query.styles.includes("art") && !t.art) return false;
    if (query.styles.includes("plain") && t.css > 0) return false;
    if (query.styles.includes("both") && !(t.modes.dark && t.modes.light)) return false;
    if (words.length === 0) return true;
    const haystack = `${t.name} ${t.author} ${t.about} ${t.slug}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
  if (color) {
    const near = (t: CatalogTheme) =>
      Math.min(colorDistance(t.modes[mode]!.accent, color), colorDistance(t.modes[mode]!.action, color), colorDistance(t.modes[mode]!.canvas, color));
    return list.map((t) => ({ t, d: near(t) })).sort((a, b) => a.d - b.d).map(({ t }) => t);
  }
  const links = (t: CatalogTheme) => Number(!t.hosted);
  if (query.sort === "name") return list.sort((a, b) => collator.compare(a.name, b.name));
  if (query.sort === "color") return list.sort((a, b) => links(a) - links(b) || a.hue - b.hue);
  if (query.sort === "new") return list.sort((a, b) => links(a) - links(b) || b.added.localeCompare(a.added) || b.stars - a.stars);
  // Popular: every author's first theme, then every second one, so big packs do not fill the page.
  const turn = new Map<CatalogTheme, number>();
  const count = new Map<string, number>();
  for (const t of [...list].sort((a, b) => b.stars - a.stars || Number(b.art) - Number(a.art) || Number(b.css > 0) - Number(a.css > 0))) {
    const n = count.get(t.repo) ?? 0;
    turn.set(t, t.hosted ? n : n + 1000);
    count.set(t.repo, n + 1);
  }
  return list.sort((a, b) => turn.get(a)! - turn.get(b)! || b.stars - a.stars || Number(b.art) - Number(a.art) || a.slug.localeCompare(b.slug));
}
