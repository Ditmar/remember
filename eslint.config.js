const { defineConfig } = require('eslint/config')
const expo = require('eslint-config-expo/flat')

const colorValue = '/^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$|rgba?\\(|hsla?\\()/i'

module.exports = defineConfig([
  expo,
  { ignores: ['dist/*', '.expo/*', 'coverage/*', 'expo-env.d.ts'] },
  {
    // Node and browsers have these, so the tests pass, but Hermes, the engine on the phone, throws.
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-properties': [
        'error',
        { property: 'toSorted', message: 'Hermes does not have it, and the app would close. Use [...list].sort().' },
        { object: 'Array', property: 'fromAsync', message: 'Hermes does not have it.' },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/design-system/tokens/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: `Literal[value=${colorValue}]`, message: 'Use a colour of the theme. Values only live in tokens/.' },
        { selector: `TemplateElement[value.raw=${colorValue}]`, message: 'Use a colour of the theme.' },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/design-system/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/design-system/*'], message: "Import from '@/design-system'." }] },
      ],
    },
  },
])
