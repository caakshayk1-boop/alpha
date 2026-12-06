import tseslint from 'typescript-eslint';
export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/.next/**', '**/dist/**', '**/out/**', '**/.expo/**', 'supabase/**'] },
  ...tseslint.configs.recommended,
  { files: ['**/*.{ts,tsx}'], rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }], '@typescript-eslint/no-explicit-any': 'error' } },
  { files: ['packages/domain/src/**/*.ts'], rules: { 'no-restricted-imports': ['error', { patterns: ['react', 'react-native', 'expo*', '@supabase/*', '**/apps/**'] }] } }
);
