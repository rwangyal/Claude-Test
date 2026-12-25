module.exports = {
  root: true,
  env: { node: true, es2022: true, jest: true },
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
  plugins: ['@typescript-eslint'],
  extends: ['eslint:recommended', 'plugin:@typescript-eslint/recommended'],
  ignorePatterns: ['dist', 'coverage', 'node_modules'],
  rules: {
    // Same convention as tsc: a leading underscore marks a deliberately unused parameter.
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
    // The existing API and database helpers use `any` on purpose; tightening them is separate work.
    '@typescript-eslint/no-explicit-any': 'off',
  },
};
