/** Proves each guardrail fires on code that breaks it. */
import { spawnSync } from 'node:child_process'
import { ESLint } from 'eslint'
import { expect, test } from 'vitest'

const eslint = new ESLint()

async function rulesBrokenBy(code: string, filePath = 'src/core/position.ts'): Promise<(string | null)[]> {
  const results = await eslint.lintText(code, { filePath })
  return results.flatMap((result) => result.messages.map((message) => message.ruleId))
}

test.each([
  ['a timer', 'setTimeout(() => undefined, 1)', 'no-restricted-globals'],
  ['a timer through globalThis', 'globalThis.setTimeout(() => undefined, 1)', 'no-restricted-properties'],
  ['Date', 'export const now = Date.now()', 'no-restricted-globals'],
  ['any', 'export const x: any = 1', '@typescript-eslint/no-explicit-any'],
  ['a cast', 'export const x = 1 as number', '@typescript-eslint/consistent-type-assertions'],
  ['a non-null assertion', 'export const f = (x?: string) => x!', '@typescript-eslint/no-non-null-assertion'],
  ['an inline comment', 'export const x = 1 // why', 'fitrace/header-only-comments'],
  ['a specification that is trusted instead of proven', '//@ assume x > 0\nexport const x = 1', 'fitrace/header-only-comments'],
  ['a second header', '/** One. */\n/** Two. */\nexport const x = 1', 'fitrace/header-only-comments'],
  ['a long header', `/**${'\n * more'.repeat(9)}\n */\nexport const x = 1`, 'fitrace/header-only-comments'],
])('lint rejects %s', async (_name, code, rule) => {
  expect(await rulesBrokenBy(code)).toContain(rule)
})

test('a lint suppression does not work', async () => {
  const code = '/* eslint-disable */\nexport const now = Date.now()'
  expect(await rulesBrokenBy(code)).toContain('no-restricted-globals')
})

test('lint accepts a specification that Lean checks', async () => {
  const code = 'export function same(x: number): number {\n  //@ verify\n  //@ ensures \\result === x\n  return x\n}\n'
  expect(await rulesBrokenBy(code)).toEqual([])
})

test('lint accepts a short header, and Date in the time module', async () => {
  expect(await rulesBrokenBy('/** Time. */\nexport const now = Date.now()\n', 'src/core/time.ts')).toEqual([])
})

test('the import table rejects every edge it does not list', () => {
  const run = spawnSync(
    '../../../node_modules/.bin/depcruise',
    ['--config', '../../../.dependency-cruiser.js', '--output-type', 'err', 'src'],
    { cwd: 'tests/guardrails/violations', encoding: 'utf8' },
  )
  const reported = run.stdout.split('\n').filter((line) => line.includes('error not-in-allowed'))
  expect(reported.map((line) => line.split(': ')[1]).sort()).toEqual([
    'src/core/imports-view.ts → src/view/map.ts',
    'src/readers/csv.ts → src/readers/other.ts',
    'src/view/map.ts → src/app/main.ts',
  ])
})
