/** Drives the production build in a real Chrome through the rodney CLI. */
import { execFile, spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { promisify } from 'node:util'
import { build, preview } from 'vite'

const env = { ...process.env, RODNEY_HOME: '.rodney' }
const run = promisify(execFile)

export async function rodney(...args: string[]): Promise<string> {
  const { stdout } = await run('uvx', ['rodney', ...args], { env, timeout: 12_000 })
  return stdout.trim()
}

async function startChromeDetachedFromOurOutput(): Promise<void> {
  const chrome = spawn('uvx', ['rodney', 'start'], { env, stdio: 'ignore' })
  const code = await new Promise<number | null>((resolve) => chrome.once('exit', resolve))
  if (code !== 0) throw new Error(`rodney start exited with ${String(code)}`)
}

export async function startApp(): Promise<{ url: string; stop: () => Promise<void> }> {
  await mkdir('screenshots', { recursive: true })
  await build({ logLevel: 'warn' })
  const server = await preview({ preview: { port: 0 } })
  const url = server.resolvedUrls?.local[0]
  if (url === undefined) throw new Error('vite preview did not report a URL')
  await startChromeDetachedFromOurOutput()
  return {
    url,
    stop: async () => {
      await rodney('stop')
      await server.close()
    },
  }
}

export async function load(fixture: string): Promise<void> {
  await rodney('file', 'input[type=file]', `tests/fixtures/${fixture}.csv`)
  await rodney('waitstable')
}

export const DOT_LABELS = `[...document.querySelectorAll('[data-dot]')].map((dot) => dot.ariaLabel).join(' | ')`
