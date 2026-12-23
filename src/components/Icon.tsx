import { icon, type IconName } from "../preview/icons.ts";

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return <span className="icon" aria-hidden dangerouslySetInnerHTML={{ __html: icon(name, size) }} />;
}
