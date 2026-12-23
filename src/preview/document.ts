import { APP_THEME_VARIABLES, type ThemeColorRole } from "../engine/t3code/themePalettes.ts";
import type { Mode, Palette } from "../engine/types.ts";
import { icon } from "./icons.ts";

export const PREVIEW_WIDTH = 1280;
export const PREVIEW_HEIGHT = 800;

const monogram = (letters: string, color: string) =>
  `<span data-slot="project-monogram"><svg viewBox="0 0 16 16" width="16" height="16"><rect width="16" height="16" rx="4" fill="${color}" fill-opacity=".22"/><text x="8" y="11" text-anchor="middle" font-size="7.5" font-weight="700" fill="${color}">${letters}</text></svg></span>`;

function thread(row: {
  id: string;
  project: string;
  mono: string;
  title: string;
  branch: string;
  state: string;
  current?: boolean;
}) {
  return `<li data-thread-item="${row.id}" data-sidebar-section="threads"><div data-sidebar-row="${row.id}" role="button"${row.current ? ' aria-current="page"' : ' aria-current="false"'}>
<div class="row-line">${row.mono}<span class="truncate">${row.project}</span><span class="spacer"></span>${row.state}</div>
<div class="row-title truncate">${row.title}</div>
<div class="row-line">${icon("git-branch", 12)}<span class="truncate">${row.branch}</span><span class="spacer"></span>${icon("laptop", 12)}</div>
</div></li>`;
}

const BODY = `<div class="shell" data-slot="sidebar-wrapper">
<div class="group peer" data-slot="sidebar" data-side="left" data-state="expanded" data-variant="sidebar">
<div data-slot="sidebar-gap"></div>
<div data-slot="sidebar-container" data-app-sidebar="true"><div data-slot="sidebar-inner" data-sidebar="sidebar">
<div data-slot="sidebar-header">${icon("panel-left")}<span class="wordmark"><b>T3</b> Code</span><span class="stage">Nightly</span></div>
<div class="side-search">${icon("search", 15)}<span>Search</span><span class="spacer"></span>${icon("list-filter", 15)}${icon("folder-plus", 15)}${icon("square-pen", 15)}</div>
<ul data-slot="sidebar-content">
${thread({ id: "a", project: "pixel-forge", mono: monogram("PF", "#d946ef"), title: "Ship onboarding v2", branch: "feat/onboarding-v2", current: true, state: `<span class="row-state state-working when-working" data-chat-thread-status-line><span class="shimmer">Working</span></span><span class="row-state when-idle">now</span>` })}
${thread({ id: "b", project: "orbit-api", mono: monogram("OA", "#10b981"), title: "Fix flaky checkout test", branch: "fix/checkout-flake", state: `<span class="row-state state-done">${icon("circle-check", 12)}Done</span>` })}
${thread({ id: "c", project: "lumen-docs", mono: monogram("LD", "#f43f5e"), title: "Design tokens audit", branch: "chore/design-tokens", state: `<span class="row-state state-input">${icon("circle-help", 12)}Input</span>` })}
${thread({ id: "d", project: "aurora-web", mono: monogram("AW", "#3b82f6"), title: "Refactor auth middleware", branch: "feat/auth-middleware", state: "<span>4h</span>" })}
${thread({ id: "e", project: "orbit-api", mono: monogram("OA", "#10b981"), title: "Migrate to Postgres 17", branch: "feat/postgres-17", state: "<span>1d</span>" })}
${thread({ id: "f", project: "nimbus-cli", mono: monogram("NC", "#f59e0b"), title: "Release notes for 2.4", branch: "release/2.4", state: "<span>2d</span>" })}
</ul>
<div class="side-label">Settled<span class="spacer"></span>23</div>
<div data-slot="sidebar-footer">${icon("settings")}${icon("git-pull-request")}${icon("chart-no-axes-column")}</div>
</div></div></div>
<main data-slot="sidebar-inset"><div data-chat-column>
<header data-chat-header>${monogram("PF", "#d946ef")}<span class="crumb">pixel-forge</span><span class="crumb">/</span><strong style="font-weight:550">Ship onboarding v2</strong><span class="spacer"></span><button data-slot="button" data-toolbar-control data-pressed tabindex="-1">${icon("text-align-start")}</button><button data-slot="button" data-toolbar-control tabindex="-1">${icon("panel-bottom")}</button><button data-slot="button" data-toolbar-control tabindex="-1">${icon("panel-right")}</button></header>
<div data-chat-canvas>
<div data-workspace-area="conversation" role="region"><div class="messages-timeline-scroll">
<div data-timeline-row-kind="message" data-message-role="user"><div data-user-message-bubble>Tighten the onboarding flow and add a progress indicator.</div></div>
<div data-timeline-row-kind="work"><div class="work-line">${icon("terminal", 15)}Read 6 files, edited 3</div></div>
<div data-timeline-row-kind="message" data-message-role="assistant"><div class="chat-markdown">
<p>Onboarding is now <strong>three steps instead of five</strong>, with a slim progress bar across the top. The steps live in <code>steps.ts</code>.</p>
<ul><li><strong>Merged steps:</strong> profile and preferences share one screen.</li><li><strong>Progress bar:</strong> 4px, eases between steps.</li><li><strong>Skip:</strong> available after the first step.</li></ul>
<div class="chat-markdown-codeblock"><div class="chat-markdown-codeblock-header"><span>steps.ts</span>${icon("copy", 13)}</div><pre><code><span class="tok-k">export const</span> steps = [<span class="tok-s">"welcome"</span>, <span class="tok-s">"profile"</span>, <span class="tok-s">"ready"</span>];
<span class="tok-k">export function</span> <span class="tok-f">progress</span>(index: number) {
  <span class="tok-k">return</span> (index + <span class="tok-n">1</span>) / steps.length;
}</code></pre></div>
</div></div>
<div class="when-working" data-timeline-row-kind="working"><div class="work-line shimmer" data-thread-now-line>Working for 18s</div></div>
</div></div>
<div class="details-slot"><div data-thread-details-card class="dropdown-glass">
<section><div class="detail">${icon("laptop", 15)}This computer</div><div class="detail">${icon("folder", 15)}Local checkout</div></section>
<section><div class="detail">${icon("git-branch", 15)}<span class="truncate">feat/onboarding-v2</span></div><div class="detail">${icon("square-pen", 15)}Changes<span class="spacer"></span><small class="add">+48</small><small class="del">−12</small></div></section>
</div></div>
<div data-workspace-area="composer" data-chat-composer-overlay="true"><div class="chat-composer-lane"><div data-chat-composer-stack="true"><form data-chat-composer-form="true"><div data-slot="composer-shell"><div data-slot="composer-host"><div data-chat-composer-main-surface="true"><div data-chat-composer-surface="true">
<div class="composer-tiptap" role="textbox">Ask anything. @ files, $ skills, / commands</div>
<div data-chat-composer-footer="true">${icon("paperclip")}<span class="spacer"></span><span class="model"><i></i>Opus 5.6 <span>High</span></span>${icon("mic")}<button class="send bg-message-action rounded-full when-idle" data-slot="button" type="button" aria-label="Send message" tabindex="-1">${icon("arrow-up")}</button><button class="send bg-message-action rounded-full when-working" data-slot="button" type="button" aria-label="Stop generation" tabindex="-1">${icon("square", 13)}</button></div>
</div></div></div></div>
<div data-slot="composer-context-strip">${icon("laptop", 13)}This computer<span class="spacer"></span>${icon("shield-off", 13)}Full access</div>
</form></div></div></div>
</div></div></main></div>`;

/** Scripts never run in here and nothing loads from other hosts, whatever the theme's CSS says. */
export function previewDocument(appCss: string, options: { origin?: string } = {}): string {
  const self = options.origin ?? "";
  const policy = `default-src 'none'; style-src 'unsafe-inline'; img-src data: blob: ${self}; font-src data: ${self}`;
  return `<!doctype html><html lang="en" data-agent="idle"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><title>T3 Code preview</title><style>${appCss}</style><style id="theme"></style></head><body>${BODY}</body></html>`;
}

export type PreviewState = {
  slug: string;
  mode: Mode;
  palette: Palette;
  css: string;
  image?: string | undefined;
  working: boolean;
};

/** Puts a theme on a preview document, the way T3 Code puts it on the app. */
export function applyPreview(doc: Document, state: PreviewState) {
  const html = doc.documentElement;
  html.classList.toggle("dark", state.mode === "dark");
  html.dataset.themeId = state.slug;
  html.dataset.agent = state.working ? "working" : "idle";
  for (const role of Object.keys(APP_THEME_VARIABLES) as ThemeColorRole[]) {
    html.style.setProperty(APP_THEME_VARIABLES[role], state.palette[role]);
  }
  if (state.image) html.style.setProperty("--theme-background-image", `url("${state.image}")`);
  else html.style.removeProperty("--theme-background-image");
  const sheet = doc.getElementById("theme")!;
  if (sheet.textContent !== state.css) sheet.textContent = state.css;
}
