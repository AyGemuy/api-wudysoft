import { createContext, useContext } from "react";
import { DEFAULT_CONFIG } from "@/lib/themes";

const ThemeContext = createContext({
  config: DEFAULT_CONFIG,
  setConfig: () => {},
  openStudio: () => {},
});

const useTheme = () => useContext(ThemeContext);

export { ThemeContext, useTheme };
