module.exports = {
  preset: 'ts-jest', testEnvironment: 'node', testMatch: ['**/tests/**/*.test.ts'],
  transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: { module: 'commonjs', target: 'ES2022', esModuleInterop: true }, diagnostics: true }] }
};
