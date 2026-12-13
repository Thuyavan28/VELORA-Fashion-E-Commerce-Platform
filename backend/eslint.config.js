const js = require('@eslint/js');
const globals = require('globals');
module.exports = [
  { ignores: ['node_modules/**', 'coverage/**'] },
  js.configs.recommended,
  { languageOptions: { globals: { ...globals.node, ...globals.jest }, ecmaVersion: 2023, sourceType: 'commonjs' }, rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_' }] } }
];
