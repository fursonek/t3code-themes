import assert from "node:assert/strict";
import { test } from "node:test";
import { looksLikeTheme, normalizeTheme, resolvePalettes, toWear } from "../src/engine/resolve.ts";
import { themeContrastRatio } from "../src/engine/t3code/themeColors.ts";
import { hexToRgb } from "../src/engine/resolve.ts";
import type { CatalogTheme } from "../src/engine/types.ts";
import { themePage } from "./page.ts";

const seeds = { name: "Test", appearance: "dark", canvas: "#101418", accent: "#ff8a5c" };

test("package.json and other JSON files are not themes", () => {
  assert.equal(looksLikeTheme({ name: "pkg", version: "1.0.0" }), false);
  assert.equal(looksLikeTheme({ ...seeds, appearance: "auto" }), false);
  assert.equal(looksLikeTheme(seeds), true);
});

test("a themes-folder file becomes one that Add theme accepts", () => {
  const theme = normalizeTheme(seeds, "test");
  assert.deepEqual(theme, { version: 1, id: "test", ...seeds, colors: { canvas: "#101418", accent: "#ff8a5c" } });
});

test("themes that T3 Code would refuse are refused", () => {
  const refused = (change: object, reason: RegExp) =>
    assert.throws(() => normalizeTheme({ ...seeds, ...change }, "test"), reason);
  refused({ css: "body{background:url(https://example.com/a.png)}" }, /remote/);
  refused({ css: "@import 'https://example.com/a.css';" }, /remote/);
  refused({ css: "a".repeat(100_001) }, /css/);
  refused({ colors: { nonsense: "#fff" } }, /not a color role/);
  refused({ colors: { canvas: "var(--x)" } }, /not a literal/);
  refused({ name: "n".repeat(49) }, /48/);
  refused({ version: 2 }, /version/);
});

test("two seeds give all 61 roles, and a variant gives the other mode", () => {
  const theme = normalizeTheme({ ...seeds, variants: { light: { canvas: "#ffffff", accent: "#b3261e" } } }, "test");
  const palettes = resolvePalettes(theme);
  assert.deepEqual(Object.keys(palettes).sort(), ["dark", "light"]);
  assert.equal(Object.keys(palettes.dark!).length, 61);
  assert.equal(palettes.light!.canvas, "#ffffff");
});

test("the site stays readable in a theme that hides its text", () => {
  const theme = normalizeTheme({ ...seeds, colors: { canvas: "#101010", text: "#111111", textMuted: "#00000000" } }, "test");
  const wear = toWear(resolvePalettes(theme).dark!, "dark");
  const contrast = (a: string, b: string) => themeContrastRatio(hexToRgb(a), hexToRgb(b));
  assert.ok(contrast(wear.text, wear.canvas) >= 7);
  assert.ok(contrast(wear.muted, wear.canvas) >= 4.5);
  assert.ok(contrast(wear.actionText, wear.action) >= 4.5);
});

test("a theme's name cannot add markup to its page", () => {
  const shell = `<head><title>x</title><meta name="description" content="x" /><meta property="og:title" content="x" /><meta property="og:description" content="x" /></head>`;
  const theme = { slug: "a", name: `"><script>alert(1)</script> $&`, author: "x", modes: { light: {} } } as unknown as CatalogTheme;
  const page = themePage(shell, theme, "https://example.com/");
  assert.equal(page.includes("<script"), false);
  assert.ok(page.includes("$&#38;"));
  assert.ok(page.includes("https://example.com/shots/a.light.webp"));
});
