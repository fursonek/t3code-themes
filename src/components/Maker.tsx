import { useEffect, useMemo, useState } from "react";
import type { Mode, ThemeFile } from "../engine/types.ts";
import { REPO_URL } from "../lib/config.ts";
import { CopyButton } from "./CopyButton.tsx";
import { Icon } from "./Icon.tsx";
import { PreviewWindow } from "./PreviewWindow.tsx";

type Engine = typeof import("../engine/resolve.ts");

const PAIRS: [string, string][] = [
  ["#0f1420", "#ff8a5c"],
  ["#1b1026", "#5ce1c6"],
  ["#f3efe4", "#b3261e"],
  ["#0c1f1a", "#f2c14e"],
  ["#eaf1fb", "#3b4ad8"],
  ["#22161a", "#ff7aa8"],
];

const lightness = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];
  return (r * 0.299 + g * 0.587 + b * 0.114) / 255;
};

export function Maker() {
  const [name, setName] = useState("My theme");
  const [pair, setPair] = useState(PAIRS[0]!);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [canvas, accent] = pair;
  const mode: Mode = lightness(canvas) < 0.5 ? "dark" : "light";

  useEffect(() => {
    void import("../engine/resolve.ts").then(setEngine);
  }, []);

  const file: ThemeFile = useMemo(() => {
    const label = name.trim() || "My theme";
    const id = label.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
    return { version: 1, id: id || "my-theme", name: label, appearance: mode, canvas, accent, colors: { canvas, accent } };
  }, [name, mode, canvas, accent]);
  const palette = useMemo(() => engine?.resolvePalettes(file)[mode], [engine, file, mode]);

  return (
    <section className="make" id="make" aria-labelledby="make-title">
      <div className="make-text">
        <h2 id="make-title">Two colours make a theme</h2>
        <p>
          T3 Code works out the other 59 from a background and an accent. Pick yours, watch the
          window, and copy the result.
        </p>
        <div className="make-fields">
          <label className="field">
            <span>Name</span>
            <input value={name} maxLength={48} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="well" style={{ background: canvas }}>
            <span>Background</span>
            <input type="color" value={canvas} onChange={(event) => setPair([event.target.value, accent])} />
          </label>
          <label className="well" style={{ background: accent }}>
            <span>Accent</span>
            <input type="color" value={accent} onChange={(event) => setPair([canvas, event.target.value])} />
          </label>
        </div>
        <div className="pairs" role="group" aria-label="Starting points">
          {PAIRS.map((option) => (
            <button
              key={option[0]}
              type="button"
              aria-label={`Start from ${option[0]} and ${option[1]}`}
              aria-pressed={option[0] === canvas && option[1] === accent}
              style={{ background: `linear-gradient(135deg, ${option[0]} 50%, ${option[1]} 50%)` }}
              onClick={() => setPair(option)}
            />
          ))}
        </div>
        <div className="actions">
          <CopyButton text={() => `${JSON.stringify(file, null, 2)}\n`} />
        </div>
        <div className="share">
          <h3>Share it here</h3>
          <p>
            Put the file in a public GitHub repository with an open licence and the
            topic <code>t3code-theme</code>. The catalog looks for new themes every day.
          </p>
          <p>
            Own a theme here and want it changed or gone?{" "}
            <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer">Open an issue <Icon name="external-link" size={14} /></a>
          </p>
        </div>
      </div>
      <div className="make-window">
        {palette ? <PreviewWindow palette={palette} mode={mode} /> : <div className="window" style={{ aspectRatio: "1280 / 800" }} />}
      </div>
    </section>
  );
}
