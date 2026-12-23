import { useEffect, useRef, useState } from "react";
import type { CatalogTheme, Mode } from "../engine/types.ts";
import { stillness } from "../lib/transition.ts";

type Props = {
  themes: CatalogTheme[];
  mode: Mode;
  index: number;
  /** `gliding` stays true until the pointer lets go. */
  onPick: (index: number, gliding: boolean) => void;
  /** Bars rise from left to right when this turns true. */
  risen: boolean;
};

const LENS = 13;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Every theme as one bar in rainbow order. The bars near the pointer grow wide enough to aim at. */
export function Strip({ themes, mode, index, onPick, risen }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wake = useRef<() => void>(() => {});
  const live = useRef({ themes, mode, index, risen, pointer: null as number | null, dragging: false });
  const [hover, setHover] = useState<{ index: number; x: number } | null>(null);
  Object.assign(live.current, { themes, mode, index, risen });

  useEffect(() => {
    const el = canvas.current!;
    const pen = el.getContext("2d")!;
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let focus = -1;
    let lens = 0;
    let rise = stillness.matches ? 1.6 : 0;

    const draw = (now: number) => {
      frame = 0;
      const step = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const { themes: list, mode: shown, index: picked, pointer, risen: up } = live.current;
      const count = list.length;
      const wantFocus = pointer ?? (picked + 0.5) / count;
      const wantLens = pointer === null ? 0.5 : 1;
      if (focus < 0) focus = wantFocus;
      const ease = stillness.matches ? 1 : 1 - Math.exp(-step * (live.current.dragging ? 30 : 13));
      focus += (wantFocus - focus) * ease;
      lens += (wantLens - lens) * ease;
      if (up) rise = Math.min(1.6, rise + step * 1.5);

      const power = LENS * lens;
      const center = focus * width;
      // Fisheye that leaves the focus where it is, so the bar under the pointer is always the
      // one at that share of the list.
      const place = (share: number) => {
        const right = share >= focus;
        const side = right ? 1 - focus : focus;
        if (side <= 0) return center;
        const t = Math.abs(share - focus) / side;
        return center + (right ? 1 : -1) * side * width * (((power + 1) * t) / (power * t + 1));
      };

      pen.clearRect(0, 0, width, height);
      let left = place(0);
      for (let i = 0; i < count; i++) {
        const right = place((i + 1) / count);
        const wear = list[i]!.modes[shown]!;
        const size = right - left;
        const near = Math.exp(-(((left + right) / 2 - center) ** 2) / (width * 0.075) ** 2);
        const grown = clamp((rise - i / count) / 0.6, 0, 1);
        const bounce = grown === 1 ? 1 : 1 - (1 - grown) ** 3;
        let tall = height * (0.3 + 0.42 * near * lens) * bounce;
        if (i === picked) tall += height * 0.2 * bounce;
        const gap = size > 5 ? 1.5 : 0;
        const x = left + gap / 2;
        const w = Math.max(size - gap, 0.7);
        const top = height - tall;
        const radius = w > 7 ? Math.min(5, w / 3) : 0;
        pen.fillStyle = wear.accent;
        pen.beginPath();
        pen.roundRect(x, top, w, tall * 0.7 + 1, [radius, radius, 0, 0]);
        pen.fill();
        pen.fillStyle = wear.action;
        pen.fillRect(x, top + tall * 0.7, w, tall * 0.3);
        left = right;
      }
      const settled = Math.abs(wantFocus - focus) < 0.00005 && Math.abs(wantLens - lens) < 0.002 && (!up || rise >= 1.6);
      if (!settled) frame = requestAnimationFrame(draw);
    };
    wake.current = () => {
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };
    const observer = new ResizeObserver(([entry]) => {
      const ratio = Math.min(2, devicePixelRatio || 1);
      width = entry!.contentRect.width;
      height = entry!.contentRect.height;
      el.width = Math.round(width * ratio);
      el.height = Math.round(height * ratio);
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      wake.current();
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => wake.current(), [themes, mode, index, risen]);

  const at = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = clamp((event.clientX - box.left) / box.width, 0, 0.99999);
    return { share, x: event.clientX - box.left, index: Math.floor(share * themes.length) };
  };
  const follow = (event: React.PointerEvent) => {
    const spot = at(event);
    live.current.pointer = spot.share;
    setHover({ index: spot.index, x: spot.x });
    wake.current();
    return spot.index;
  };
  const leave = () => {
    live.current.pointer = null;
    setHover(null);
    wake.current();
  };
  const release = (event: React.PointerEvent) => {
    if (!live.current.dragging) return;
    live.current.dragging = false;
    onPick(at(event).index, false);
    if (event.pointerType !== "mouse") leave();
  };

  const hovered = hover ? themes[hover.index] : undefined;
  return (
    <div
      className="strip"
      role="slider"
      tabIndex={0}
      aria-label="Themes by colour"
      aria-valuemin={1}
      aria-valuemax={themes.length}
      aria-valuenow={index + 1}
      aria-valuetext={themes[index]?.name}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        live.current.dragging = true;
        onPick(follow(event), true);
      }}
      onPointerMove={(event) => {
        const next = follow(event);
        if (live.current.dragging && next !== live.current.index) onPick(next, true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={() => !live.current.dragging && leave()}
      onKeyDown={(event) => {
        const move = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 20, PageDown: -20 }[event.key];
        const next = event.key === "Home" ? 0 : event.key === "End" ? themes.length - 1 : move === undefined ? null : clamp(index + move, 0, themes.length - 1);
        if (next === null) return;
        event.preventDefault();
        onPick(next, false);
      }}
    >
      <canvas ref={canvas} />
      {hovered && hover ? (
        <div className="strip-tag" style={{ "--x": `${hover.x}px` } as React.CSSProperties}>
          <span>{hovered.name}</span>
        </div>
      ) : null}
    </div>
  );
}
