import type { ReactNode } from "react";
import { Link } from "../../router/Link";

/**
 * Minimal inline markup for legal text:
 *  - `[PLACEHOLDER]` (values from src/config/legal.ts) is highlighted so it cannot be missed,
 *  - `[label](url)` becomes a link (internal paths use the router),
 *  - `**bold**` becomes strong text,
 *  - bare e-mail addresses become mailto links.
 */
const SPLIT = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\[[A-ZÇĞİÖŞÜ0-9 /.-]+\]|[\w.+-]+@[\w-]+\.[\w.-]+)/g;
const BOLD = /^\*\*([^*]+)\*\*$/;
const LINK = /^\[([^\]]+)\]\(([^)]+)\)$/;
const PLACEHOLDER = /^\[[A-ZÇĞİÖŞÜ0-9 /.-]+\]$/;
const EMAIL = /^[\w.+-]+@[\w-]+\.[\w.-]+$/;

export function renderRich(text: string): ReactNode[] {
  return text.split(SPLIT).map((part, i) => {
    const bold = BOLD.exec(part);
    if (bold) return <strong key={i}>{bold[1]}</strong>;
    const link = LINK.exec(part);
    if (link) {
      const [, label, href] = link;
      return href.startsWith("/") ? <Link key={i} to={href}>{label}</Link> : <a key={i} href={href} rel="noreferrer noopener">{label}</a>;
    }
    if (PLACEHOLDER.test(part)) return <mark key={i} className="legal__placeholder">{part}</mark>;
    if (EMAIL.test(part)) return <a key={i} href={`mailto:${part}`}>{part}</a>;
    return part;
  });
}
