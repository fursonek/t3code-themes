import "@fontsource-variable/mona-sans/wdth.css";
import "./styles.css";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { start } from "./lib/store.ts";
import { loadCatalog } from "./lib/themes.ts";

const root = createRoot(document.getElementById("root")!);
loadCatalog().then(
  () => {
    const sweep = start();
    root.render(<App sweep={sweep} />);
    // Colour changes glide, but only after the first paint.
    requestAnimationFrame(() => requestAnimationFrame(() => (document.documentElement.dataset.ready = "")));
  },
  (error: Error) =>
    root.render(
      <div className="failure">
        <h1>The themes did not load</h1>
        <p>{error.message} Check your connection, then try again.</p>
        <button type="button" className="button primary" onClick={() => location.reload()}>Try again</button>
      </div>,
    ),
);
