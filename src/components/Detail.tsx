import { useEffect, useMemo, useState } from "react";
import { THEME_COLOR_ROLES } from "../engine/t3code/themePalettes.ts";
import type { CatalogTheme } from "../engine/types.ts";
import { BASE, fileUrl, shotUrl } from "../lib/config.ts";
import { closeTheme, openTheme, setMode, toast, useStore } from "../lib/store.ts";
import { loadTheme, modeFor, similar, strip, type LoadedTheme } from "../lib/themes.ts";
import { copyText, CopyButton } from "./CopyButton.tsx";
import { Icon } from "./Icon.tsx";
import { NamePlate } from "./NamePlate.tsx";
import { PreviewWindow } from "./PreviewWindow.tsx";
import { Tile } from "./Tile.tsx";

const readable = (role: string) => role.replace(/([A-Z])/g, " $1").toLowerCase();
const cssSize = (chars: number) =>
  chars === 0 ? "None, colours only" : chars < 1000 ? `${chars} characters` : `${Math.round(chars / 1000)} KB`;

export function Detail({ theme }: { theme: CatalogTheme }) {
  const mode = useStore((s) => s.mode);
  const shown = modeFor(theme, mode);
  const [working, setWorking] = useState(false);
  const [full, setFull] = useState<LoadedTheme | null>(null);
  const [role, setRole] = useState<string | null>(null);
  // Two full rows of the grid, whatever its width.
  const near = useMemo(() => similar(theme, mode, Math.max(4, Math.floor(innerWidth / 340) * 2)), [theme, mode]);
  const palette = full?.palettes[shown];
  const list = strip(shown);
  const at = list.indexOf(theme);
  const step = (by: number) => openTheme(list[(at + by + list.length) % list.length]!.slug);

  useEffect(() => {
    let current = true;
    setFull(null);
    setRole(null);
    loadTheme(theme.slug).then((loaded) => current && setFull(loaded), () => {});
    // The arrows lead to these two, so have their pictures at hand.
    for (const by of [-1, 1]) new Image().src = shotUrl(list[(at + by + list.length) % list.length]!.slug, shown);
    return () => {
      current = false;
    };
  }, [theme]);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if ((event.target as HTMLElement).closest("input, textarea, [role=slider]")) return;
      if (event.key === "Escape") closeTheme();
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  });

  return (
    <article className="detail-page">
      <div className="detail-nav">
        <a
          className="button quiet"
          href={BASE}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey) return;
            event.preventDefault();
            closeTheme({ x: event.clientX, y: event.clientY });
          }}
        >
          <Icon name="arrow-left" />
          All themes
        </a>
        <span className="detail-steps">
          <button type="button" className="button quiet square" aria-label="Previous colour" onClick={() => step(-1)}>
            <Icon name="arrow-left" />
          </button>
          <button type="button" className="button quiet square" aria-label="Next colour" onClick={() => step(1)}>
            <Icon name="arrow-right" />
          </button>
        </span>
      </div>

      <NamePlate name={theme.name} />

      <div className="detail-main">
        <div className="detail-window" data-shot={theme.slug}>
          <PreviewWindow key={theme.slug} theme={theme} mode={mode} working={working} poster />
        </div>
        <aside>
          <p className="hero-by">
            by <a href={`https://github.com/${theme.author}`} target="_blank" rel="noreferrer">{theme.author}</a>
          </p>
          {theme.about ? <p className="about">{theme.about}</p> : null}
          <div className="actions">
            <CopyButton theme={theme} />
            <a className="button" href={fileUrl(`${theme.slug}.json`)} download={`${theme.slug}.json`}>
              <Icon name="download" />
              Download
            </a>
          </div>
          <div className="switches">
            <Pair
              label="Appearance"
              value={shown}
              options={[
                { id: "dark", label: "Dark", off: !theme.modes.dark },
                { id: "light", label: "Light", off: !theme.modes.light },
              ]}
              onChange={(next, from) => setMode(next as "dark" | "light", from)}
            />
            <Pair
              label="Agent"
              value={working ? "working" : "idle"}
              options={[
                { id: "idle", label: "Idle" },
                { id: "working", label: "Working" },
              ]}
              onChange={(next) => setWorking(next === "working")}
            />
          </div>
          <dl className="facts">
            <div><dt>Custom CSS</dt><dd>{cssSize(theme.css)}</dd></div>
            {theme.animated ? (
              <div><dt>Motion</dt><dd>{theme.calm ? "Yes, stops with reduced motion" : "Yes, ignores reduced motion"}</dd></div>
            ) : null}
            <div><dt>Licence</dt><dd><a href={`${BASE}licenses/${theme.repo.replace("/", "--")}.txt`} target="_blank" rel="noreferrer">{theme.license}</a></dd></div>
            <div><dt>Source</dt><dd><a href={theme.url} target="_blank" rel="noreferrer">{theme.repo}</a></dd></div>
          </dl>
        </aside>
      </div>

      <section className="palette" aria-label="Colours">
        <p className="palette-now" aria-live="polite">
          {role && palette ? (
            <><b>{readable(role)}</b> {palette[role as keyof typeof palette]}</>
          ) : (
            "Every colour in the theme. Select one to copy it."
          )}
        </p>
        <div className="palette-band" onPointerLeave={() => setRole(null)}>
          {THEME_COLOR_ROLES.map((name, i) => {
            const value = palette?.[name];
            return (
              <button
                key={name}
                type="button"
                aria-label={`Copy ${readable(name)}${value ? `, ${value}` : ""}`}
                style={{ background: value ?? "var(--raised)", "--i": i } as React.CSSProperties}
                onPointerEnter={() => setRole(name)}
                onFocus={() => setRole(name)}
                onClick={() =>
                  value && copyText(value).then(() => toast("Colour copied", `${readable(name)} is ${value}`), (error: Error) => toast("Colour not copied", error.message))
                }
              />
            );
          })}
        </div>
      </section>

      <section className="install">
        <h2>Add it to T3 Code</h2>
        {theme.image ? (
          <ol>
            <li>Download <a href={fileUrl(`${theme.slug}.json`)} download={`${theme.slug}.json`}>the theme</a> and <a href={fileUrl(theme.image)} download={theme.image}>its background image</a>. Keep both file names.</li>
            <li>Move both files to <code>.t3/userdata/themes</code> in your home folder.</li>
            <li>In T3 Code, open Settings, then Appearance, and choose {full?.file.name ?? theme.name}.</li>
          </ol>
        ) : (
          <ol>
            <li>Copy the theme with the button above.</li>
            <li>In T3 Code, open Settings, then Appearance, and choose Add theme.</li>
            <li>Paste, then select Add theme.</li>
          </ol>
        )}
      </section>

      <section className="near">
        <h2>Close in colour</h2>
        <div className="grid">
          {near.map((t) => (
            <div className="cell" key={t.slug}><Tile theme={t} mode={mode} /></div>
          ))}
        </div>
      </section>
    </article>
  );
}

function Pair({ label, value, options, onChange }: {
  label: string;
  value: string;
  options: { id: string; label: string; off?: boolean }[];
  onChange: (id: string, from: { x: number; y: number }) => void;
}) {
  return (
    <div className="pair">
      <span>{label}</span>
      <div className="segments" role="group" aria-label={label} data-at={options.findIndex((o) => o.id === value)}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={option.id === value}
            disabled={option.off}
            title={option.off ? `This theme has no ${option.label.toLowerCase()} version` : undefined}
            onClick={(event) => onChange(option.id, { x: event.clientX, y: event.clientY })}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
