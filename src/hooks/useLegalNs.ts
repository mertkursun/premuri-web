import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { loadLegalNs } from "../i18n/legalNs";

/** True once the namespace is loaded for the current (and fallback) language. */
export function useLegalNs(ns: string): boolean {
  const { i18n } = useTranslation();
  const lang = i18n.language === "en" ? "en" : "tr";
  const [loaded, setLoaded] = useState<string>("");
  const key = `${lang}/${ns}`;
  useEffect(() => {
    let isCurrent = true;
    void Promise.all([loadLegalNs(ns, lang), loadLegalNs(ns, "tr")]).then(() => {
      if (isCurrent) setLoaded(key);
    });
    return () => {
      isCurrent = false;
    };
  }, [ns, lang, key]);
  return loaded === key;
}
