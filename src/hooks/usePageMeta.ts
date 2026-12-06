import { useEffect } from "react";
import { SITE_URL } from "../config/site";

const setContent = (selector: string, value: string): void => {
  document.querySelector(selector)?.setAttribute("content", value);
};

/** Sets the title, description, canonical address and the matching Open Graph / Twitter tags for the current page. */
export function usePageMeta(title: string, description: string): void {
  useEffect(() => {
    const path = window.location.pathname.replace(/\/+$/, "");
    const url = `${SITE_URL}${path || "/"}`;
    document.title = title;
    setContent('meta[name="description"]', description);
    setContent('meta[property="og:title"]', title);
    setContent('meta[property="og:description"]', description);
    setContent('meta[property="og:url"]', url);
    setContent('meta[name="twitter:title"]', title);
    setContent('meta[name="twitter:description"]', description);
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", url);
  }, [title, description]);
}
