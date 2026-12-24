import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

/**
 * Sets `document.title` to "<page> · <suffix>" and moves focus to the step's heading on arrival (DESIGN-CONSOLE §8.1
 * Erişilebilirlik, §10); `focusKey` (the path) repeats that when the shell stays mounted. Returns the ref for the `<h1 tabIndex={-1}>`.
 */
export function usePageMeta(titleText: string, options: { focus?: boolean; focusKey?: string } = {}) {
  const { t } = useTranslation("console");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shouldFocus = options.focus ?? true;
  const suffix = t("meta.suffix");

  useEffect(() => {
    document.title = `${titleText} · ${suffix}`;
  }, [titleText, suffix]);

  useEffect(() => {
    if (shouldFocus) headingRef.current?.focus({ preventScroll: true });
  }, [shouldFocus, options.focusKey]);

  return headingRef;
}
