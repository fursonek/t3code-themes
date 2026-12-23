import { useEffect } from "react";
import { Detail } from "./components/Detail.tsx";
import { focusSearch, Header } from "./components/Header.tsx";
import { Hero } from "./components/Hero.tsx";
import { Icon } from "./components/Icon.tsx";
import { Maker } from "./components/Maker.tsx";
import { Wall } from "./components/Wall.tsx";
import { REPO_URL } from "./lib/config.ts";
import { useStore } from "./lib/store.ts";
import { catalog, findTheme } from "./lib/themes.ts";

export function App({ sweep }: { sweep: boolean }) {
  const open = useStore((s) => s.open);
  const theme = findTheme(open);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest("input, textarea");
      if ((event.key === "/" && !typing) || (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey))) {
        event.preventDefault();
        focusSearch();
      }
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, []);

  return (
    <>
      <a className="skip" href="#themes">Skip to all themes</a>
      <Header />
      <main>
        {theme ? <Detail theme={theme} /> : null}
        <div hidden={Boolean(theme)}>
          <Hero sweep={sweep} />
          <Wall />
          <Maker />
        </div>
      </main>
      <Footer />
      <Toast />
    </>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <p>
        This is an unofficial community project. It is not affiliated with, endorsed by, or
        maintained by T3 Tools, Inc.
      </p>
      <p>
        {catalog.themes.length.toLocaleString("en")} themes from {catalog.repos} sources, last
        checked {catalog.updated}. Themes belong to their authors and keep their own licences.
        Previews run in a copy of the T3 Code window, so small details can differ from the app.
      </p>
      <p className="footer-links">
        <a href={REPO_URL} target="_blank" rel="noreferrer">Source code</a>
        <a href="https://github.com/pingdotgg/t3code" target="_blank" rel="noreferrer">T3 Code</a>
        <a href="https://t3themes.com" target="_blank" rel="noreferrer">t3themes.com</a>
        <a href="https://github.com/pingdotgg/t3code/blob/main/docs/user/appearance.md" target="_blank" rel="noreferrer">Theme docs</a>
      </p>
    </footer>
  );
}

function Toast() {
  const toast = useStore((s) => s.toast);
  return (
    <div className="toasts" role="status">
      {toast ? (
        <div className="toast" key={toast.id}>
          <Icon name={/not/.test(toast.title) ? "x" : "check"} />
          <div>
            <b>{toast.title}</b>
            <p>{toast.text}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
