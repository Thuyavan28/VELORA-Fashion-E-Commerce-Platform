import definitions from '../../themes.json';
import palette from './palette.json';

const { light: day, dark: night, ...brand } = palette;

// Mix with black for small white labels while keeping the original brand
// colours on icons, active indicators, switches and artwork.
function shade(hex: string, strength: number) {
  return '#' + [1, 3, 5].map((i) =>
    Math.round(parseInt(hex.slice(i, i + 2), 16) * strength).toString(16).padStart(2, '0'),
  ).join('');
}

const actions = {
  buttonPrimary: shade(brand.primary, 0.8),
  primaryPressed: shade(brand.primary, 0.68),
  buttonDisabled: day.secondary,
  badge: shade(brand.primary, 0.8),
  onPrimary: brand.canvas,
  bagAction: brand.paymentAccent,
  onOrange: brand.canvas,
  orangeLabelShadow: shade(brand.paymentAccent, 0.52),
  onAccent: brand.canvas,
};
function createColors(mode: 'light' | 'dark') {
  const tones = palette[mode];
  const dark = mode === 'dark';
  return {
    ...brand,
    ...tones,
    ...actions,
    background: dark ? brand.ink : brand.canvas,
    collectionCard: dark ? night.border : actions.buttonPrimary,
    buttonNeutral: dark ? night.border : day.secondary,
    buttonSecondary: dark ? night.border : day.secondary,
    menuSurface: dark ? night.border : day.surface,
    menuText: dark ? brand.canvas : day.text,
    menuIcon: dark ? night.secondary : brand.primary,
    menuIconSurface: dark ? night.surface : day.input,
    menuDivider: dark ? actions.buttonDisabled : day.border,
    menuChevron: dark ? brand.canvas : day.secondary,
    muted: tones.secondary,
    link: brand.primary,
    promotion: brand.accent,
    tint: brand.primary + (dark ? '26' : '12'),
    overlay: brand.ink + (dark ? 'A6' : '66'),
    heroText: brand.canvas,
    heroShade: brand.ink + (dark ? 'D6' : 'CC'),
  };
}
export const light = createColors('light');
export const dark = createColors('dark');
export type Colors = typeof light;

export const motion = { fast: 150, standard: 350, slow: 580 };
export const elevation = {
  navigation: {
    shadowColor: palette.ink,
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 4,
  },
};
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, section: 32, wide: 40, huge: 48 };
export const radius = { sm: 6, md: 10, lg: 16, xl: 20, pill: 999 };
export const iconSize = { sm: 18, md: 22, lg: 28 };
export const layout = {
  maxContentWidth: 1552,
  // One gutter system is shared by every screen, header, grid and form.
  phoneGutter: 16,
  tabletGutter: 32,
  desktopGutter: 48,
  phoneSectionGap: spacing.section,
  desktopSectionGap: spacing.wide,
  cardGap: spacing.lg,
};
export function pageGutter(width: number) {
  if (width >= 1024) return layout.desktopGutter;
  if (width >= 768) return layout.tabletGutter;
  return width < 360 ? 12 : layout.phoneGutter;
}
export function pageSectionGap(width: number) {
  return width >= 768 ? layout.desktopSectionGap : layout.phoneSectionGap;
}
export function pageContentWidth(width: number) {
  return Math.min(width, layout.maxContentWidth) - pageGutter(width) * 2;
}
export function gridColumns(width: number) {
  if (width >= 1280) return 5;
  if (width >= 960) return 4;
  if (width >= 680) return 3;
  return 2;
}
export function gridCardWidth(width: number, gap = layout.cardGap) {
  const columns = gridColumns(width);
  return (pageContentWidth(width) - gap * (columns - 1)) / columns - 0.25;
}
export const typography = {
  wordmark: { fontFamily: 'Outfit_800ExtraBold', fontSize: 32, lineHeight: 40, letterSpacing: 4 },
  display: { fontFamily: 'Outfit_700Bold', fontSize: 40, lineHeight: 46, letterSpacing: -0.7 },
  title: { fontFamily: 'Outfit_700Bold', fontSize: 28, lineHeight: 34, letterSpacing: -0.3 },
  heading: { fontFamily: 'Outfit_600SemiBold', fontSize: 24, lineHeight: 30, letterSpacing: -0.2 },
  product: { fontFamily: 'Inter_600SemiBold', fontSize: 15, lineHeight: 22 },
  body: { fontFamily: 'Inter_500Medium', fontSize: 16, lineHeight: 26 },
  caption: { fontFamily: 'Inter_500Medium', fontSize: 12, lineHeight: 18 },
  price: { fontFamily: 'Inter_600SemiBold', fontSize: 18, lineHeight: 26 },
  button: { fontFamily: 'Inter_600SemiBold', fontSize: 15, lineHeight: 20 },
  nav: { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20 },
} as const;
export type ThemeMode = keyof typeof definitions | 'system';
export const themeModes = [...Object.keys(definitions), 'system'] as ThemeMode[];
export const themes = Object.fromEntries(Object.entries(definitions).map(([id, entry]) => {
  const isDark = entry.base === 'dark';
  return [id, { label: entry.label, isDark, colors: { ...(isDark ? dark : light), ...entry.colors } }];
})) as Record<keyof typeof definitions, { label: string; isDark: boolean; colors: Colors }>;
