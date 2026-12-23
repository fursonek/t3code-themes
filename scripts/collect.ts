// Finds T3 Code themes on GitHub, checks them by T3 Code's own import rules, and writes
// src/data/catalog.json, public/themes/<slug>.json and public/licenses/<repo>.txt.
// Themes without a licence that allows copying are listed as links only.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {
  looksLikeTheme,
  normalizeTheme,
  resolvePalettes,
  stripPosition,
  toWear,
} from "../src/engine/resolve.ts";
import type { Catalog, CatalogTheme, Mode, ThemeFile } from "../src/engine/types.ts";

const root = path.resolve(import.meta.dirname, "..");
const out = {
  catalog: path.join(root, "src/data/catalog.json"),
  themes: path.join(root, "public/themes"),
  licenses: path.join(root, "public/licenses"),
};
const token =
  process.env.GITHUB_TOKEN ?? execFileSync("gh", ["auth", "token"], { encoding: "utf8" }).trim();
const headers = {
  authorization: `Bearer ${token}`,
  accept: "application/vnd.github+json",
  "user-agent": "t3code-themes-collector",
};

const SEARCHES = [
  "t3code theme",
  "t3code themes",
  "t3-code theme",
  '"t3 code" theme',
  '"t3 code" themes',
  "t3code-theme in:name",
  "t3 theme dark light t3code",
  "topic:t3code-theme",
  "topic:t3code-themes",
  "topic:t3-code theme",
];
const OPEN = new Set(["MIT", "Apache-2.0", "Unlicense", "CC0-1.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "0BSD", "MIT-0", "WTFPL"]);
const SKIP_PATH =
  /(^|\/)(node_modules|vendor|third-party|\.[^/]+|dist|perf|tests?|fixtures?)\/|(^|\/)(package(-lock)?|tsconfig[^/]*|manifest|catalog|components|vercel|wrangler|plugin|marketplace)\.json$/i;
const IMAGE = /\.(webp|png|jpe?g)$/i;
const MAX_IMAGE_BYTES = 16 * 1024 * 1024;

type Repo = {
  full_name: string;
  html_url: string;
  description: string | null;
  fork: boolean;
  default_branch: string;
  stargazers_count: number;
  created_at: string;
  license: { spdx_id: string | null } | null;
};
type TreeFile = { path: string; type: string; size?: number };
type Found = { repo: Repo; path: string; tree: TreeFile[]; theme: ThemeFile; hash: string };

async function pool<T>(items: T[], size: number, work: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) await work(items[next++]!);
    }),
  );
}

async function get(url: string, init?: RequestInit): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
      if (response.status < 500 || attempt === 2) return response;
    } catch (error) {
      if (attempt === 2) throw error;
    }
    await new Promise((done) => setTimeout(done, 400 * 2 ** attempt));
  }
}

const rawUrl = (repo: string, branch: string, file: string) =>
  `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(branch)}/${file.split("/").map(encodeURIComponent).join("/")}`;
const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return undefined;
  }
};
const slugify = (text: string) =>
  text.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "theme";
/** One pack puts its own title before each of its 500 names. */
const label = (name: string) => name.replace(/^T3 Themes · /, "").trim();
const nameKey = (name: string) => label(name).toLowerCase();

const exclude = JSON.parse(await readFile(path.join(root, "data/exclude.json"), "utf8")) as {
  repos: string[];
  slugs: string[];
};
const previous: Catalog | null = existsSync(out.catalog)
  ? JSON.parse(await readFile(out.catalog, "utf8"))
  : null;
const firstSeen = new Map(previous?.themes.map((t) => [`${t.repo}/${nameKey(t.name)}`, t]) ?? []);

// 1. Repositories
const repos = new Map<string, Repo>();
await pool(SEARCHES, 5, async (q) => {
  for (let page = 1; page <= 2; page++) {
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=100&page=${page}`;
    const response = await get(url, { headers });
    if (!response.ok) throw new Error(`GitHub search failed (${response.status}) for ${q}`);
    const { items } = (await response.json()) as { items: Repo[] };
    for (const repo of items) repos.set(repo.full_name.toLowerCase(), repo);
    if (items.length < 100) break;
  }
});
const candidates = [...repos.values()].filter((repo) => {
  const about = `${repo.full_name} ${repo.description ?? ""}`;
  return !repo.fork && !exclude.repos.includes(repo.full_name.toLowerCase()) && /theme|skin/i.test(about) && /t3/i.test(about);
});

// 2. Theme files
const problems = new Map<string, number>();
const found: Found[] = [];
const jobs: { repo: Repo; path: string; tree: TreeFile[] }[] = [];
await pool(candidates, 10, async (repo) => {
  const response = await get(
    `https://api.github.com/repos/${repo.full_name}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`,
    { headers },
  );
  if (!response.ok) return;
  const { tree } = (await response.json()) as { tree: TreeFile[] };
  for (const file of tree) {
    if (file.type === "blob" && file.path.endsWith(".json") && !SKIP_PATH.test(file.path) && file.size! > 60 && file.size! < 700_000) {
      jobs.push({ repo, path: file.path, tree });
    }
  }
});
await pool(jobs, 24, async (job) => {
  const response = await get(rawUrl(job.repo.full_name, job.repo.default_branch, job.path));
  if (!response.ok) return;
  const raw = parseJson(await response.text());
  if (!looksLikeTheme(raw)) return;
  try {
    const file = path.posix.basename(job.path, ".json");
    const id = slugify(typeof raw.id === "string" ? raw.id : /^(theme|index)$/i.test(file) ? String(raw.name) : file);
    const theme = normalizeTheme(raw, id);
    const { canvas, accent, colors, css, variants } = theme;
    const hash = createHash("sha256").update(JSON.stringify([canvas, accent, colors, variants, css])).digest("hex");
    found.push({ ...job, theme, hash });
  } catch (error) {
    const reason = (error as Error).message.replace(/"[^"]*"|\.\w+/g, "…");
    problems.set(reason, (problems.get(reason) ?? 0) + 1);
  }
});

// 3. One entry per theme: collections often carry copies of someone else's file.
const perRepo = Map.groupBy(found, (item) => item.repo.full_name);
const isOpen = (repo: Repo) => OPEN.has(repo.license?.spdx_id ?? "");
const size = (item: Found) => perRepo.get(item.repo.full_name)!.length;
const byStars = (a: Found, b: Found) =>
  Number(isOpen(b.repo)) - Number(isOpen(a.repo)) ||
  b.repo.stargazers_count - a.repo.stargazers_count ||
  size(a) - size(b) ||
  a.repo.full_name.localeCompare(b.repo.full_name) ||
  a.path.length - b.path.length ||
  a.path.localeCompare(b.path);
// The author usually has the smaller repository. Credit goes there, and so does the licence
// question: a copy in an MIT collection does not make an unlicensed original free to host.
found.sort((a, b) => size(a) - size(b) || byStars(a, b));
const seenHash = new Map<string, string>();
const copies = new Map<string, number>();
const seenName = new Set<string>();
const kept = found.filter(({ repo, theme, hash }) => {
  const own = `${repo.full_name}/${nameKey(theme.name)}`;
  const first = seenHash.get(hash);
  if (first && first !== repo.full_name) {
    const pair = `${repo.full_name} repeats ${first}`;
    copies.set(pair, (copies.get(pair) ?? 0) + 1);
  }
  if (first || seenName.has(own)) return false;
  seenHash.set(hash, repo.full_name);
  seenName.add(own);
  return true;
});
// Better-known themes get the shorter addresses.
kept.sort(byStars);

function describe(theme: ThemeFile) {
  const css = theme.css ?? "";
  const palettes = resolvePalettes(theme);
  const modes = Object.fromEntries(
    Object.entries(palettes).map(([mode, palette]) => [mode, toWear(palette, mode as Mode)]),
  );
  return {
    css: css.length,
    animated: /@keyframes|<animate|%3Canimate|offset-distance/i.test(css),
    calm: /prefers-reduced-motion/.test(css),
    art: /url\(\s*["']?data:image|--theme-background-image/i.test(css),
    modes,
    hue: stripPosition(modes[theme.appearance]!),
  };
}

// 4. t3themes.com: its repository has no licence, so only link to the pages.
const gallery = "SunkenInTime/t3-themes";
const listing = await get(`https://api.github.com/repos/${gallery}/git/trees/main?recursive=1`, { headers });
const galleryFiles = listing.ok
  ? ((await listing.json()) as { tree: TreeFile[] }).tree.filter((f) => /^themes\/[^/]+\.json$/.test(f.path))
  : [];
const names = new Set(kept.map((item) => nameKey(item.theme.name)));
const linked: CatalogTheme[] = [];
await pool(galleryFiles, 24, async (file) => {
  const response = await get(rawUrl(gallery, "main", file.path));
  const raw = response.ok ? parseJson(await response.text()) : undefined;
  if (!looksLikeTheme(raw) || names.has(nameKey(String(raw.name)))) return;
  const id = path.posix.basename(file.path, ".json");
  if (exclude.slugs.includes(id)) return;
  try {
    const theme = normalizeTheme(raw, id);
    const known = firstSeen.get(`t3themes.com/${nameKey(theme.name)}`);
    linked.push({
      slug: id,
      name: theme.name,
      author: typeof raw.author === "string" ? raw.author : "unknown",
      repo: "t3themes.com",
      url: `https://t3themes.com/themes/${id}/`,
      about: "",
      stars: 0,
      added: known?.added ?? (previous ? new Date().toISOString().slice(0, 10) : "2026-11-01"),
      license: null,
      hosted: false,
      ...describe(theme),
    });
  } catch {
    // The gallery runs the same parser, so this only happens when its rules move ahead of ours.
  }
});
linked.sort((a, b) => a.slug.localeCompare(b.slug));

const total = kept.length + linked.length;
if (previous && total < previous.themes.length * 0.7) {
  throw new Error(`Only ${total} themes, was ${previous.themes.length}. Keeping the last good scan.`);
}

// 5. Write files
await Promise.all([out.themes, out.licenses].map((dir) => rm(dir, { recursive: true, force: true })));
await Promise.all([out.themes, out.licenses, path.dirname(out.catalog)].map((dir) => mkdir(dir, { recursive: true })));

// A theme keeps its address for as long as it is in the catalog.
const slugs = new Set<string>(exclude.slugs);
const reserved = new Set(previous?.themes.map((t) => t.slug));
function takeSlug(base: string, owner: string, known: CatalogTheme | undefined): string {
  if (known && !slugs.has(known.slug)) {
    slugs.add(known.slug);
    return known.slug;
  }
  const options = [base, slugify(`${base}-${owner}`)];
  for (let n = 2; ; n++) {
    const slug = options.shift() ?? slugify(`${base.slice(0, 44)}-${n}`);
    if (!slugs.has(slug) && !reserved.has(slug)) {
      slugs.add(slug);
      return slug;
    }
  }
}
const themes: CatalogTheme[] = [];
const licensed = new Map<string, Found>();
const imageJobs: { item: Found; entry: CatalogTheme; file: string }[] = [];
for (const item of kept) {
  const { repo, theme } = item;
  const owner = repo.full_name.split("/")[0]!;
  const known = firstSeen.get(`${repo.full_name}/${nameKey(theme.name)}`);
  const slug = takeSlug(theme.id, owner, known);
  const hosted = isOpen(repo);
  const entry: CatalogTheme = {
    slug,
    name: label(theme.name),
    author: owner,
    repo: repo.full_name,
    url: `${repo.html_url}/blob/${repo.default_branch}/${item.path.split("/").map(encodeURIComponent).join("/")}`,
    about: "",
    stars: repo.stargazers_count,
    added: known?.added ?? (previous ? new Date().toISOString() : repo.created_at).slice(0, 10),
    license: hosted ? repo.license!.spdx_id : null,
    hosted,
    ...describe(theme),
  };
  if (perRepo.get(repo.full_name)!.length <= 3) entry.about = (repo.description ?? "").slice(0, 200);
  themes.push(entry);
  if (!hosted) continue;
  licensed.set(repo.full_name, item);
  if (theme.css?.includes("--theme-background-image")) {
    const stem = item.path.replace(/\.json$/, "");
    const dir = path.posix.dirname(item.path);
    const images = item.tree.filter((file) => IMAGE.test(file.path) && file.size! <= MAX_IMAGE_BYTES);
    const image =
      images.find((file) => file.path.replace(IMAGE, "") === stem) ??
      images.find((file) => path.posix.basename(file.path).replace(IMAGE, "") === theme.id) ??
      images.find((file) => path.posix.dirname(file.path) === dir && /background|wallpaper|\bbg\b/i.test(file.path));
    if (image) imageJobs.push({ item, entry, file: image.path });
  }
  await writeFile(path.join(out.themes, `${slug}.json`), `${JSON.stringify({ ...theme, id: slug }, null, 2)}\n`);
}
await pool(imageJobs, 4, async ({ item, entry, file }) => {
  const response = await get(rawUrl(item.repo.full_name, item.repo.default_branch, file));
  if (!response.ok) return;
  const image = `${entry.slug}.webp`;
  await sharp(Buffer.from(await response.arrayBuffer()))
    .resize({ width: 2560, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(path.join(out.themes, image));
  entry.image = image;
});
await pool([...licensed.values()], 12, async ({ repo, tree }) => {
  const file = tree.find((f) => /^(licen[cs]e|copying|unlicense)(\.(md|txt))?$/i.test(f.path));
  const response = file && (await get(rawUrl(repo.full_name, repo.default_branch, file.path)));
  const text = response?.ok ? await response.text() : `${repo.license!.spdx_id}\n`;
  await writeFile(path.join(out.licenses, `${repo.full_name.replace("/", "--")}.txt`), `${repo.html_url}\n\n${text}`);
});

linked.sort((a, b) => a.slug.localeCompare(b.slug));
for (const entry of linked) {
  themes.push({ ...entry, slug: takeSlug(entry.slug, "t3themes", firstSeen.get(`t3themes.com/${nameKey(entry.name)}`)) });
}

const catalog: Catalog = {
  updated: new Date().toISOString().slice(0, 10),
  repos: new Set(themes.map((t) => t.repo)).size,
  themes,
};
await writeFile(out.catalog, `${JSON.stringify(catalog)}\n`);
console.log({
  candidates: candidates.length,
  jsonFiles: jobs.length,
  valid: found.length,
  unique: kept.length,
  hosted: themes.filter((t) => t.hosted).length,
  linkOnly: themes.filter((t) => !t.hosted).length,
  images: imageJobs.length,
  copies: Object.fromEntries([...copies].sort((a, b) => b[1] - a[1]).slice(0, 12)),
  rejected: Object.fromEntries([...problems].sort((a, b) => b[1] - a[1]).slice(0, 8)),
});
