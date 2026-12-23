// Photographs every hosted theme in the preview window: public/shots/<slug>.<mode>.webp.
// Only new or changed themes are taken again. Options: --only=a,b  --shard=1/3  --out=dir
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";
import sharp from "sharp";
import { APP_THEME_VARIABLES } from "../src/engine/t3code/themePalettes.ts";
import { resolvePalettes } from "../src/engine/resolve.ts";
import type { Catalog, Mode, ThemeFile } from "../src/engine/types.ts";
import { PREVIEW_HEIGHT, PREVIEW_WIDTH, previewDocument } from "../src/preview/document.ts";

const root = path.resolve(import.meta.dirname, "..");
const args = Object.fromEntries(process.argv.slice(2).map((arg) => arg.replace(/^--/, "").split("=")));
const outDir = path.resolve(root, args.out ?? "public/shots");
const [shard, shards] = (args.shard ?? "1/1").split("/").map(Number) as [number, number];
const only = args.only?.split(",");
const PAGES = Number(args.pages ?? 4);

const catalog = JSON.parse(await readFile(path.join(root, "src/data/catalog.json"), "utf8")) as Catalog;
const appCss = await readFile(path.join(root, "src/preview/app.css"), "utf8");
const inter = await readFile(path.join(root, "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"));
const fontCss = `@font-face{font-family:"Inter Variable";font-weight:100 900;src:url(data:font/woff2;base64,${inter.toString("base64")}) format("woff2")}`;
const html = previewDocument(fontCss + appCss);
const recipe = createHash("sha256").update(html).digest("hex");
await mkdir(outDir, { recursive: true });

type Job = { slug: string; mode: Mode; hash: string; theme: ThemeFile; image?: string | undefined };
const jobs: Job[] = [];
const wanted = new Set<string>();
for (const entry of catalog.themes) {
  if (!entry.hosted || (only && !only.includes(entry.slug))) continue;
  const text = await readFile(path.join(root, `public/themes/${entry.slug}.json`), "utf8");
  const hash = createHash("sha256").update(recipe).update(text).digest("hex").slice(0, 16);
  for (const mode of Object.keys(entry.modes) as Mode[]) {
    wanted.add(`${entry.slug}.${mode}`);
    jobs.push({ slug: entry.slug, mode, hash, theme: JSON.parse(text), image: entry.image });
  }
}
// One small ledger per picture keeps parallel shards from writing the same file.
const ledger = path.join(root, "data/shots");
await mkdir(ledger, { recursive: true });
const stamp = (job: Job) => path.join(ledger, `${job.slug}.${job.mode}`);
const todo: Job[] = [];
for (const [index, job] of jobs.entries()) {
  if (index % shards !== shard - 1) continue;
  const done =
    !args.out &&
    existsSync(path.join(outDir, `${job.slug}.${job.mode}.webp`)) &&
    existsSync(stamp(job)) &&
    (await readFile(stamp(job), "utf8")) === job.hash;
  if (!done) todo.push(job);
}
if (!only && !args.out && shard === 1) {
  for (const file of await readdir(outDir)) {
    if (!wanted.has(file.replace(/\.webp$/, ""))) await rm(path.join(outDir, file));
  }
}

const started = Date.now();
const browser = await chromium.launch({ channel: "chrome", args: ["--force-color-profile=srgb"] });
let next = 0;
let taken = 0;
const failed: string[] = [];
await Promise.all(
  Array.from({ length: Math.min(PAGES, todo.length) }, async () => {
    const context = await browser.newContext({ viewport: { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT } });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    while (next < todo.length) {
      const job = todo[next++]!;
      try {
        await page.setContent(html);
        const image = job.image
          ? `data:image/webp;base64,${(await readFile(path.join(root, "public/themes", job.image))).toString("base64")}`
          : undefined;
        await page.evaluate(
          async ({ vars, palette, css, mode, slug, image }) => {
            const el = document.documentElement;
            el.classList.toggle("dark", mode === "dark");
            el.dataset.themeId = slug;
            for (const [role, name] of Object.entries(vars)) el.style.setProperty(name, palette[role]!);
            if (image) el.style.setProperty("--theme-background-image", `url("${image}")`);
            document.getElementById("theme")!.textContent = css;
            await document.fonts.ready;
            await new Promise((done) => setTimeout(done, css ? 380 : 40));
          },
          {
            vars: APP_THEME_VARIABLES as Record<string, string>,
            palette: resolvePalettes(job.theme)[job.mode]! as Record<string, string>,
            css: job.theme.css ?? "",
            mode: job.mode,
            slug: job.theme.id,
            image,
          },
        );
        const png = await page.screenshot({ type: "png" });
        await sharp(png).resize(880).webp({ quality: 74 }).toFile(path.join(outDir, `${job.slug}.${job.mode}.webp`));
        if (!args.out) await writeFile(stamp(job), job.hash);
        taken++;
      } catch (error) {
        failed.push(`${job.slug}.${job.mode}: ${(error as Error).message.split("\n")[0]}`);
      }
    }
  }),
);
await browser.close();
console.log(`shard ${shard}/${shards}: ${taken} taken, ${failed.length} failed, ${((Date.now() - started) / 1000).toFixed(0)}s`);
if (failed.length) console.log(failed.slice(0, 10).join("\n"));
