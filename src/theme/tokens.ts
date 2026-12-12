import { Platform } from 'react-native';

/**
 * Design system Rémi — crème, blanc cassé, rouge profond, rose poudré.
 * Toutes les couleurs passent par ces jetons : aucune valeur en dur dans les écrans.
 */
export const palette = {
  red: '#A8172B',
  redBright: '#D7344A',
  redDeep: '#7E0F20',
  powder: '#F2D4D7',
  powderDeep: '#E7B9BE',
  cream: '#FAF5EE',
  offWhite: '#FFFCF8',
  ink: '#2B1B1E',
  night: '#120C0D',
};

const light = {
  background: palette.cream,
  surface: palette.offWhite,
  surfaceMuted: '#F3ECE4',
  card: '#FFFFFF',
  text: palette.ink,
  textSecondary: '#7B676B',
  textTertiary: '#A8979A',
  primary: palette.red,
  primaryPressed: palette.redDeep,
  onPrimary: '#FFFFFF',
  primarySoft: palette.powder,
  accent: palette.powderDeep,
  border: 'rgba(43, 27, 30, 0.08)',
  separator: 'rgba(43, 27, 30, 0.06)',
  success: '#2F7D5B',
  warning: '#B26A12',
  danger: '#B3261E',
  overlay: 'rgba(18, 12, 13, 0.45)',
  calm: '#E9EEF0', // section « On se retrouve » : tons apaisés
  calmText: '#3E5560',
  shadow: '#5A2A31',
};

const dark: typeof light = {
  background: palette.night,
  surface: '#1B1315',
  surfaceMuted: '#241A1D',
  card: '#221719',
  text: '#F7ECE8',
  textSecondary: '#BBA6AA',
  textTertiary: '#8A7578',
  primary: '#E2475D',
  primaryPressed: '#C23246',
  onPrimary: '#FFFFFF',
  primarySoft: '#3B2126',
  accent: '#5A2E35',
  border: 'rgba(247, 236, 232, 0.10)',
  separator: 'rgba(247, 236, 232, 0.07)',
  success: '#6CC59B',
  warning: '#E3A34F',
  danger: '#F2867E',
  overlay: 'rgba(0, 0, 0, 0.6)',
  calm: '#1C2427',
  calmText: '#B9CDD5',
  shadow: '#000000',
};

export const colors = { light, dark };
export type ColorTokens = typeof light;

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 } as const;

const serif = Platform.select({ ios: 'ui-serif', android: 'serif', default: 'Georgia, serif' });
const rounded = Platform.select({ ios: 'ui-rounded', default: undefined });

export const typography = {
  display: { fontFamily: serif, fontSize: 34, lineHeight: 40, fontWeight: '600' as const, letterSpacing: -0.4 },
  title: { fontFamily: serif, fontSize: 24, lineHeight: 30, fontWeight: '600' as const, letterSpacing: -0.2 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400' as const },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '400' as const },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  caption: { fontFamily: rounded, fontSize: 12, lineHeight: 16, fontWeight: '600' as const, letterSpacing: 0.4 },
  quote: { fontFamily: serif, fontSize: 20, lineHeight: 28, fontWeight: '400' as const, fontStyle: 'italic' as const },
  number: { fontFamily: rounded, fontSize: 44, lineHeight: 48, fontWeight: '700' as const, letterSpacing: -1 },
};
export type TypographyVariant = keyof typeof typography;

export const motion = {
  spring: { damping: 16, stiffness: 180, mass: 0.9 },
  springSoft: { damping: 20, stiffness: 120 },
  fast: 160,
  normal: 260,
};
