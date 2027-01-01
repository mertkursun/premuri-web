import { X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { navigate, usePath } from "../../router/history";
import { counterpartPath, findPublicRoute, langOfPath, type PageLang } from "../../seo/routes";
import "./LangHint.css";

export const HINT_DISMISSED_KEY = "premuri.langHint.dismissed";

/** The language the browser asks for first: Turkish or, for everything else, English. */
const browserLang = (): PageLang => ((navigator.languages?.[0] ?? navigator.language ?? "").toLowerCase().startsWith("tr") ? "tr" : "en");

const subscribeToNothing = (): (() => void) => () => undefined;

function readDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(HINT_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * One line under the header for a visitor whose browser asks for the other language: the address decides the language and
 * never redirects, so links from the app, the stores and e-mails open the Turkish pages for everyone. The line is written
 * in the language it offers, leads to the same page there and can be closed for the rest of the visit. Drawn only in
 * the browser, so it is never part of the static HTML.
 */
export default function LangHint() {
  const { t } = useTranslation();
  const address = usePath();
  /* True in the browser only: the static HTML is written without a browser and never holds the line. */
  const isInBrowser = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const [isDismissed, setIsDismissed] = useState(readDismissed);
  const candidate = isInBrowser ? browserLang() : null;
  const offered = candidate !== null && !isDismissed && candidate !== langOfPath(address) && findPublicRoute(address) ? candidate : null;
  /* Pages whose first control sits right under the header make room for the line while it shows (see LangHint.css). */
  useEffect(() => {
    if (offered === null) return;
    document.documentElement.dataset.langhint = "";
    return () => {
      delete document.documentElement.dataset.langhint;
    };
  }, [offered]);
  if (offered === null) return null;
  const target = `${counterpartPath(address, offered)}${window.location.hash}`;

  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    navigate(target, (window.history.state ?? {}) as Record<string, unknown>);
  };
  const dismiss = () => {
    try {
      window.sessionStorage.setItem(HINT_DISMISSED_KEY, "1");
    } catch {
      /* Blocked storage: the line stays closed until the page is loaded again. */
    }
    setIsDismissed(true);
  };
  return (
    <aside className="langhint" lang={offered} aria-label={t(`langHint.${offered}.label`)}>
      <a className="langhint__link" href={target} hrefLang={offered} data-track="language_switch" data-track-language={offered} onClick={follow}>
        {t(`langHint.${offered}.text`)}
      </a>
      <button type="button" className="langhint__close" aria-label={t(`langHint.${offered}.dismiss`)} onClick={dismiss}>
        <X size={16} aria-hidden="true" />
      </button>
    </aside>
  );
}
