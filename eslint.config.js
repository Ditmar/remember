const { defineConfig } = require('eslint/config')
const expo = require('eslint-config-expo/flat')

const colorValue = '/^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$|rgba?\\(|hsla?\\()/i'

module.exports = defineConfig([
  expo,
  { ignores: ['dist/*', '.expo/*', 'coverage/*', 'expo-env.d.ts'] },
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
