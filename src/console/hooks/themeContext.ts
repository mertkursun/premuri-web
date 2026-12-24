import { createContext, useContext } from "react";
import type { Theme, ThemeChoice } from "./useTheme";

export interface ThemeState {
  theme: Theme;
  choice: ThemeChoice;
  choose: (choice: ThemeChoice) => void;
  toggle: () => void;
}

export const ThemeContext = createContext<ThemeState>({ theme: "light", choice: "system", choose: () => undefined, toggle: () => undefined });
export const useThemeState = (): ThemeState => useContext(ThemeContext);
