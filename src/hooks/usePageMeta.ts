import { useEffect } from "react";
import { trackPageView } from "../analytics/gtag";
import { applyPageHead } from "../seo/head";

/**
 * Sets the title, description, canonical address, hreflang alternates and the matching Open Graph / Twitter tags for the
 * current page, then reports the page view (only with the visitor's consent, see src/analytics).
 */
export function usePageMeta(title: string, description: string, noindex = false): void {
  useEffect(() => {
    applyPageHead({ title, description, noindex });
    trackPageView();
  }, [title, description, noindex]);
}
