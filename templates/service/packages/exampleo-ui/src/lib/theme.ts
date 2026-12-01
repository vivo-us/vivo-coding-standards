import { useLocalStorage } from "@kosmeo-ui/react";
import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";

export type Theme = "light" | "dark";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}

// public/theme-init.js reads the same key before the first paint.
const KEY = "exampleo-theme";

const ThemeContext = createContext<ThemeContextValue | null>(null);

const systemTheme = (): Theme =>
  window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";

/** Light or dark, kept in localStorage and applied as `data-theme` on `<html>`, which kosmeo-ui's tokens follow. */
export const ThemeModeProvider = ({ children }: { children: ReactNode }) => {
  const [stored, setStored] = useLocalStorage<Theme>(KEY, null);
  const theme = stored ?? systemTheme();

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const value = useMemo(
    () => ({
      theme,
      toggleTheme: () => setStored(theme === "dark" ? "light" : "dark"),
    }),
    [theme, setStored]
  );
  return createElement(ThemeContext.Provider, { value }, children);
};

export const useTheme = (): ThemeContextValue => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme is used outside ThemeModeProvider");
  return context;
};
