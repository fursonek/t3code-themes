import { useEffect, useState } from "react";
import type { CatalogTheme } from "../engine/types.ts";
import { toast } from "../lib/store.ts";
import { loadTheme } from "../lib/themes.ts";
import { Icon } from "./Icon.tsx";

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Older browsers and pages without clipboard permission.
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    if (!copied) throw new Error("The browser blocked copying.");
  }
}

export function CopyButton({ theme, text }: { theme?: CatalogTheme; text?: () => string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);
  useEffect(() => setCopied(false), [theme]);

  const copy = async () => {
    try {
      await copyText(theme ? (await loadTheme(theme.slug)).text : text!());
      setCopied(true);
      toast("Theme copied", "In T3 Code, open Settings, Appearance, Add theme and paste it.");
    } catch (error) {
      toast("Theme not copied", `${(error as Error).message} Try the download instead.`);
    }
  };
  return (
    <button type="button" className="button primary" data-copied={copied || undefined} onClick={copy}>
      <span className="swap">
        <Icon name="copy" />
        <Icon name="check" />
      </span>
      <span className="swap">
        <span>Copy theme</span>
        <span>Copied</span>
      </span>
    </button>
  );
}
