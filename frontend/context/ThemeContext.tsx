import { createContext, useContext, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';
import { light, themes, spacing, radius, typography, iconSize } from '../theme';
import { useThemeStore } from '../stores/theme';
const ThemeContext = createContext({ colors: light, spacing, radius, typography, iconSize, isDark: false });
export function ThemeProvider({ children }: PropsWithChildren) {
  const system = useColorScheme();
  const mode = useThemeStore(s => s.mode);
  const { colors, isDark } = themes[mode === 'system' ? system === 'dark' ? 'dark' : 'light' : mode];
  return <ThemeContext.Provider value={{ colors, spacing, radius, typography, iconSize, isDark }}>{children}</ThemeContext.Provider>;
}
export const useTheme = () => useContext(ThemeContext);
