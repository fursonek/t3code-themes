import { useLayoutEffect, useRef } from "react";

/** Width of a name at 75%, 100% and 125% stretch, for a font size of 1. It does not grow evenly. */
const widths = new Map<string, [number, number, number]>();

/**
 * Sets a name on one line that fills its measure. The typeface has a width axis, so short names
 * stretch out and long names tighten up before the size has to drop.
 */
export function NamePlate({ name, as: Tag = "h1" }: { name: string; as?: "h1" | "p" }) {
  const box = useRef<HTMLHeadingElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const ruler = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const fit = () => {
      const measure = box.current!.clientWidth;
      const tallest = Number.parseFloat(getComputedStyle(box.current!).getPropertyValue("--tallest-px"))
        || box.current!.clientHeight;
      let size = widths.get(name);
      if (!size) {
        const el = ruler.current!;
        el.textContent = name;
        size = ["75%", "100%", "125%"].map((stretch) => {
          el.style.fontStretch = stretch;
          return el.getBoundingClientRect().width / 100;
        }) as [number, number, number];
        if (document.fonts.status === "loaded") widths.set(name, size);
      }
      const [narrow, normal, wide] = size;
      const height = Math.min(tallest, measure / narrow);
      const goal = Math.min(wide, measure / height);
      const stretch = goal < normal
        ? 75 + (25 * (goal - narrow)) / (normal - narrow)
        : 100 + (25 * (goal - normal)) / (wide - normal);
      text.current!.style.fontSize = `${height}px`;
      text.current!.style.fontStretch = `${stretch}%`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box.current!);
    let alive = true;
    void document.fonts.load("800 100px 'Mona Sans Variable'").then(() => {
      if (!alive) return;
      widths.delete(name);
      fit();
    });
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, [name]);

  return (
    <Tag ref={box} className="nameplate">
      <span ref={text} className="nameplate-text">{name}</span>
      <span ref={ruler} className="nameplate-ruler" aria-hidden />
    </Tag>
  );
}
