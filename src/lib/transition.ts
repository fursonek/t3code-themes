import { flushSync } from "react-dom";

export const stillness = matchMedia("(prefers-reduced-motion: reduce)");
let running: ViewTransition | null = null;

const sharedShot = (slug: string | null | undefined) =>
  slug
    ? [...document.querySelectorAll<HTMLElement>(`[data-shot="${CSS.escape(slug)}"]`)].find((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && box.bottom > 0 && box.top < innerHeight;
      })
    : undefined;

/**
 * Changes the page inside a view transition: the new colours spread from `from`, and the picture
 * of theme `shared` travels to its new place. `change` may return work to do once React has rendered.
 */
export async function reveal(
  change: () => (() => void) | void,
  options: { shared?: string | null | undefined; from?: { x: number; y: number } | undefined } = {},
) {
  const run = () => {
    const work: { after?: (() => void) | void } = {};
    flushSync(() => {
      work.after = change();
    });
    work.after?.();
  };
  if (!document.startViewTransition || stillness.matches) return run();
  running?.skipTransition();

  const root = document.documentElement;
  const named: HTMLElement[] = [];
  const name = () => {
    const element = sharedShot(options.shared);
    if (!element) return;
    element.style.viewTransitionName = "shot";
    named.push(element);
  };
  const unname = () => {
    for (const element of named.splice(0)) element.style.viewTransitionName = "";
  };

  root.dataset.revealing = "";
  name();
  const transition = document.startViewTransition(() => {
    unname();
    run();
    name();
  });
  running = transition;
  try {
    await transition.ready;
    const { x, y } = options.from ?? { x: innerWidth / 2, y: innerHeight / 2 };
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 620, easing: "cubic-bezier(.3, 0, .1, 1)", pseudoElement: "::view-transition-new(root)" },
    );
    await transition.finished;
  } catch {
    // A newer transition took over. Its own run finishes the change.
  } finally {
    unname();
    if (running === transition) {
      running = null;
      delete root.dataset.revealing;
    }
  }
}
