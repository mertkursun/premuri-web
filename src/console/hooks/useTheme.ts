import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";
export type ThemeChoice = Theme | "system";
const STORAGE_KEY = "pc.theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function readStored(): Theme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

const systemTheme = (): Theme => (window.matchMedia(DARK_QUERY).matches ? "dark" : "light");

/**
 * The console theme: the user's choice (localStorage `pc.theme`) or the system preference. Transitions are switched off
 * for the frame of the change so that every colour does not animate at once (DESIGN-CONSOLE §13.1 rule 7).
 */
export function useTheme(): { theme: Theme; choice: ThemeChoice; choose: (choice: ThemeChoice) => void; toggle: () => void } {
  const [stored, setStored] = useState<Theme | null>(readStored);
  const [system, setSystem] = useState<Theme>(systemTheme);

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    const onChange = () => setSystem(query.matches ? "dark" : "light");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const theme = stored ?? system;

  const choose = useCallback((choice: ThemeChoice) => {
    const root = document.documentElement;
    root.classList.add("pc-theme-switching");
    setStored(choice === "system" ? null : choice);
    try {
      if (choice === "system") window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, choice);
    } catch {
      /* The choice then lasts for this page only. */
    }
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("pc-theme-switching")));
  }, []);
  const toggle = useCallback(() => choose(theme === "dark" ? "light" : "dark"), [choose, theme]);

  return { theme, choice: stored ?? "system", choose, toggle };
}
