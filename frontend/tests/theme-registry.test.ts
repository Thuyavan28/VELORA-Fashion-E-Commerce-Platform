jest.mock('../../themes.json', () => ({
  ...jest.requireActual('../../themes.json'),
  ocean: { label: 'Ocean', base: 'dark', colors: { link: '#00AACC' } },
}));

import { themes, themeModes, dark } from '../theme';

test('a registered theme inherits its base and overrides only selected tokens', () => {
  expect(themeModes).toContain('ocean');
  expect(themes).toHaveProperty('ocean', {
    label: 'Ocean',
    isDark: true,
    colors: { ...dark, link: '#00AACC' },
  });
});
