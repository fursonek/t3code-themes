import { REPO_URL, SITE_NAME, BASE } from "../lib/config.ts";
import { closeTheme, getState, setMode, useStore } from "../lib/store.ts";
import { other } from "../lib/themes.ts";
import { stillness } from "../lib/transition.ts";
import { Icon } from "./Icon.tsx";

export function focusSearch() {
  const focus = (behavior: ScrollBehavior) => {
    document.getElementById("themes")?.scrollIntoView({ behavior });
    document.getElementById("search")?.focus({ preventScroll: true });
  };
  if (getState().open) closeTheme(undefined, () => focus("instant"));
  else focus(stillness.matches ? "instant" : "smooth");
}

export function Header() {
  const mode = useStore((s) => s.mode);
  const open = useStore((s) => s.open);
  const home = (event: React.MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (!open) return;
    event.preventDefault();
    closeTheme({ x: event.clientX, y: event.clientY });
  };
  return (
    <header className="header">
      <a className="brand" href={BASE} onClick={home}>
        <span className="brand-mark" aria-hidden><i /><i /><i /><i /><i /></span>
        {SITE_NAME}
      </a>
      <span className="unofficial">Unofficial</span>
      <nav>
        {open ? null : <a href="#make">Make a theme</a>}
        <a href={REPO_URL} target="_blank" rel="noreferrer">GitHub</a>
        <button type="button" className="search-trigger" onClick={focusSearch}>
          <Icon name="search" size={16} />
          <span>Search</span>
          <kbd>/</kbd>
        </button>
        <button
          type="button"
          className="mode"
          data-mode={mode}
          aria-label={`Switch to ${other(mode)} themes`}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            setMode(other(mode), { x: box.left + box.width / 2, y: box.top + box.height / 2 });
          }}
        >
          <Icon name="moon" size={17} />
          <Icon name="sun" size={17} />
        </button>
      </nav>
    </header>
  );
}
