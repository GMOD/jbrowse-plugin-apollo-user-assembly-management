import { fileURLToPath } from 'node:url'
import tseslint from 'typescript-eslint'

import { includeIgnoreFile } from 'eslint/config'
import js from '@eslint/js'
import pluginTSDoc from 'eslint-plugin-tsdoc'
import pluginUnicorn from 'eslint-plugin-unicorn'
import globals from 'globals'

const gitignorePath = fileURLToPath(new URL('.gitignore', import.meta.url))

/** @type {import('eslint').Linter.Config[]} */
export default [
  includeIgnoreFile(gitignorePath, { gitignoreResolution: true }),
  js.configs.recommended,
  pluginUnicorn.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { projectService: true },
    },
    plugins: {
      tsdoc: pluginTSDoc,
    },
    rules: {
      // eslint built-in rules (override recommended)
      curly: 'warn',
      'new-cap': [
        'error',
        {
          newIsCap: true,
          newIsCapExceptions: [],
          capIsNew: false,
          capIsNewExceptions: [
            'Immutable.Map',
            'Immutable.Set',
            'Immutable.List',
          ],
        },
      ],
      'no-console': ['warn', { allow: ['error', 'warn', 'debug'] }],
      'no-else-return': ['error', { allowElseIf: false }],
      'no-extra-semi': 'off',
      'object-shorthand': 'warn',
      'prefer-destructuring': 'warn',
      'prefer-template': 'warn',
      radix: 'error',
      // @typescript-eslint/eslint-plugin rules (override recommended)
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-extraneous-class': [
        'error',
        { allowWithDecorator: true },
      ],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      '@typescript-eslint/restrict-template-expressions': [
        'warn',
        { allowNumber: true },
      ],
      '@typescript-eslint/return-await': 'error',
      // eslint-plugin-tsdoc rules
      'tsdoc/syntax': 'warn',
      // eslint-plugin-unicorn rules (override recommended)
      'unicorn/filename-case': 'off', // Doesn't match our file naming, maybe can be configured later
      'unicorn/no-empty-file': 'off', // False positives
      'unicorn/no-null': 'off', // A lot of null in React and other libraries
      'unicorn/prevent-abbreviations': 'off', // Doesn't guess a lot of abbreviations correctly
    },
  },
  // Don't enforce tsdoc syntax in JS files
  {
    files: ['*.{c,m,}js', '**/*.{c,m,}js'],
    rules: {
      'tsdoc/syntax': 'off',
    },
  },
]
