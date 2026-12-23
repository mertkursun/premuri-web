import { createContext, useContext } from "react";
import type { Theme } from "./useTheme";

export interface ThemeState {
  theme: Theme;
  toggle: () => void;
}

export const ThemeContext = createContext<ThemeState>({ theme: "light", toggle: () => undefined });
export const useThemeState = (): ThemeState => useContext(ThemeContext);
