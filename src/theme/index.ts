import { useColorScheme } from 'react-native';

import { colors, type ColorTokens } from './tokens';

export * from './tokens';

export function useTheme(): { c: ColorTokens; dark: boolean } {
  const scheme = useColorScheme();
  const dark = scheme === 'dark';
  return { c: dark ? colors.dark : colors.light, dark };
}

export function shadow(c: ColorTokens, level: 1 | 2 = 1) {
  return {
    shadowColor: c.shadow,
    shadowOpacity: level === 1 ? 0.06 : 0.12,
    shadowRadius: level === 1 ? 14 : 24,
    shadowOffset: { width: 0, height: level === 1 ? 4 : 10 },
    elevation: level === 1 ? 2 : 6,
  };
}
