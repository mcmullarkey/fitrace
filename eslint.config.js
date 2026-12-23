/** Lint rules. Every custom message names the fix. The table in docs/spec.md is the source. */
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'
import { headerOnlyComments } from './eslint/header-only-comments.js'

const timers = ['setTimeout', 'setInterval', 'requestAnimationFrame', 'requestIdleCallback', 'queueMicrotask']
const TIMER_MESSAGE = 'Timers patch over a missing event. Redraw in response to user input instead.'
const DATE_MESSAGE = 'Use Millis. Only src/core/time.ts may touch Date.'

const timerGlobals = timers.map((name) => ({ name, message: TIMER_MESSAGE }))
const timerProperties = timers.flatMap((property) =>
  ['window', 'globalThis', 'self'].map((object) => ({ object, property, message: TIMER_MESSAGE })),
)
const dateGlobal = { name: 'Date', message: DATE_MESSAGE }
const dateProperties = ['window', 'globalThis', 'self'].map((object) => ({
  object,
  property: 'Date',
  message: DATE_MESSAGE,
}))

export default defineConfig(
  { ignores: ['dist', 'node_modules', '.rodney', 'tests/guardrails/violations'] },
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off' },
    plugins: { fitrace: { rules: { 'header-only-comments': headerOnlyComments } } },
    rules: {
      eqeqeq: 'error',
      'fitrace/header-only-comments': 'error',
      'no-restricted-globals': ['error', ...timerGlobals, dateGlobal],
      'no-restricted-properties': ['error', ...timerProperties, ...dateProperties],
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { allowDefaultCaseForExhaustiveSwitch: false, requireDefaultForNonUnion: true },
      ],
    },
  },
  {
    files: ['src/core/time.ts'],
    rules: {
      'no-restricted-globals': ['error', ...timerGlobals],
      'no-restricted-properties': ['error', ...timerProperties],
    },
  },
)
