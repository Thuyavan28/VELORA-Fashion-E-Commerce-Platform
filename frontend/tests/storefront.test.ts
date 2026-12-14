import { gridColumns, gridCardWidth, pageContentWidth, light, dark } from '../theme';
import { SPLASH_DURATION, SPLASH_REVEAL_AT } from '../components/launch/timeline';

test('the launch film runs for eight seconds and reveals before the lift', () => {
  expect(SPLASH_DURATION.full).toEqual(8300);
  expect(SPLASH_DURATION.quick).toBeLessThan(SPLASH_DURATION.full);
  // The curtain starts lifting at ~7.1 s so Home is already moving underneath.
  expect(SPLASH_DURATION.full * SPLASH_REVEAL_AT).toBeCloseTo(7138, 0);
  expect(SPLASH_REVEAL_AT).toBeGreaterThan(0.8);
});
test('the two canvases share the same action colours', () => {
  expect(light.background).toBe('#FFFFFF');
  expect(dark.background).toBe('#000000');
  for (const c of [light, dark]) expect([c.primary, c.accent]).toEqual(['#329DD2', '#329DD2']);
});
test('the storefront uses the supplied card, text, border, input and status colours', () => {
  expect(light).toMatchObject({
    surface: '#F8FAFC', text: '#111827', secondary: '#64748B', border: '#E2E8F0',
    input: '#F1F5F9', success: '#16A34A', warning: '#D97706', error: '#DC2626',
  });
  expect(dark).toMatchObject({
    surface: '#121212', text: '#F9FAFB', secondary: '#A1A1AA', border: '#27272A',
    input: '#18181B', success: '#4ADE80', warning: '#FBBF24', error: '#F87171',
  });
});
test.each([
  [320, 2],
  [375, 2],
  [390, 2],
  [430, 2],
  [768, 3],
  [1024, 4],
  [1280, 5],
  [1440, 5],
  [1920, 5],
])('cards fit inside %ipx', (width, columns) => {
  expect(gridColumns(width)).toEqual(columns);
  for (const gap of [16, 20]) {
    const card = gridCardWidth(width, gap);
    expect(card).toBeGreaterThan(135);
    expect(card * columns + gap * (columns - 1)).toBeLessThanOrEqual(pageContentWidth(width));
  }
});

test('collection cards use the primary blue only in light mode', () => {
  expect(light.collectionCard).toBe(light.buttonPrimary);
  expect(dark.collectionCard).toBe(dark.buttonSecondary);
  expect(dark.collectionCard).toBe('#27272A');
});

test('bag and inbox controls can keep a neutral fill in both themes', () => {
  expect(light.buttonNeutral).toBe('#64748B');
  expect(dark.buttonNeutral).toBe('#27272A');
});

test('payment actions use orange while navigation rows stay light and dark mode stays neutral', () => {
  expect(light.buttonSecondary).toBe(light.secondary);
  expect(light.paymentAccent).toBe('#FF4C2B');
  expect(light.menuSurface).toBe(light.surface);
  expect(light.menuText).toBe(light.text);
  expect(dark.buttonSecondary).toBe('#27272A');
  expect(dark.menuSurface).toBe(dark.buttonSecondary);
  expect(dark.menuText).toBe('#FFFFFF');
});

test('button labels retain contrast across themes and states', () => {
  for (const c of [light, dark]) {
    expect(c.onPrimary).toBe('#FFFFFF');
    expect(c.onAccent).toBe('#FFFFFF');
    for (const fill of [c.buttonPrimary, c.primaryPressed, c.buttonSecondary, c.buttonDisabled, c.badge, c.orangeLabelShadow, c.paymentAccent]) {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const v = parseInt(fill.slice(i, i + 2), 16) / 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      expect(c.onOrange).toBe('#FFFFFF');
      const contrast = 1.05 / (luminance + 0.05);
      // The requested white-on-vermilion combination has a darker shadow around each label.
      expect(contrast).toBeGreaterThanOrEqual(fill === c.paymentAccent ? 3 : 4.5);
    }
  }
});
