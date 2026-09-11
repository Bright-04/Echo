import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      'frontend/next-env.d.ts',
      'docs/**',
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['**/*.{js,cjs,mjs,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser, ...globals.es2023 },
    },
    rules: {
      // Becomes 'error' in slice 2 once the Nest logger replaces console calls.
      'no-console': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          // '^React$' covers leftover `import React from 'react'` statements
          // predating the automatic JSX runtime (enabled below via
          // react.configs.flat['jsx-runtime']), which no longer references the
          // `React` identifier. They're genuinely unused but span most of
          // frontend/ (pages, components, tests) rather than any single file
          // this slice is scoped to touch, so removing them file-by-file is out
          // of scope here; ignore the identifier instead of editing each file.
          varsIgnorePattern: '^_|^React$',
          caughtErrors: 'none',
        },
      ],
    },
  },

  {
    // CommonJS config and script files legitimately use require().
    files: ['**/*.js', '**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },

  {
    files: ['frontend/**/*.{ts,tsx}'],
    ...react.configs.flat.recommended,
    ...react.configs.flat['jsx-runtime'],
    plugins: { react, 'react-hooks': reactHooks },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'react/prop-types': 'off',
      // TEMP(slice-4): frontend/app/channels/page.tsx and components/MessageItem.tsx
      // set state during render/effects in ways this rule flags; both are rewritten
      // when the channel page is split apart in slice 4. Remove this downgrade then.
      'react-hooks/set-state-in-effect': 'warn',
      // TEMP(slice-4): components/MessageItem.tsx relies on a useMemo pattern this
      // rule flags; rewritten when the channel page is split apart in slice 4.
      'react-hooks/use-memo': 'warn',
    },
  },

  {
    files: ['backend/test/**/*.ts', '**/*.spec.ts', '**/*.test.ts', '**/*.test.tsx'],
    languageOptions: { globals: { ...globals.jest } },
    rules: {
      // backend/test/ws.gateway.e2e.spec.ts feature-detects socket.io-client
      // with a try/catch require() so the suite can skip itself when the
      // package isn't installed; a static import can't be caught the same
      // way, so this is a deliberate, narrow allowance rather than a rewrite.
      '@typescript-eslint/no-require-imports': ['error', { allow: ['socket\\.io-client'] }],
    },
  },

  {
    // Mirrors the frontend/app/hooks/useSocket.ts override from the legacy
    // .eslintrc.json. The hook returns `socketRef.current` from its return
    // object; the file's existing `eslint-disable-next-line react-hooks/refs`
    // comment sits one line above the actual offending line (a pre-existing
    // mislocation) and out-of-scope to fix here since this file isn't
    // rewritten by any task in this slice.
    files: ['frontend/app/hooks/useSocket.ts'],
    rules: { 'react-hooks/refs': 'off' },
  },

  prettier,
];
