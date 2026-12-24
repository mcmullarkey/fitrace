/** Drives the production build in a real Chrome through the rodney CLI. */
import { execFile, spawn } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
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

type Spot = readonly [x: number, y: number]

export async function drag(path: readonly Spot[]): Promise<void> {
  const [first, ...rest] = path
  const last = path.at(-1)
  if (!first || !last) throw new Error('a drag needs a path')
  await mouse([['mouseMoved', first, 0], ['mousePressed', first, 1], ...rest.map((spot) => ['mouseMoved', spot, 1] as const), ['mouseReleased', last, 1]])
}

export async function doubleClick(spot: Spot): Promise<void> {
  await mouse([['mousePressed', spot, 1], ['mouseReleased', spot, 1], ['mousePressed', spot, 2], ['mouseReleased', spot, 2]])
}

type MouseStep = readonly [type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', spot: Spot, clickCount: number]

async function mouse(steps: readonly MouseStep[]): Promise<void> {
  const state: unknown = JSON.parse(await readFile('.rodney/state.json', 'utf8'))
  const debugUrl = textIn(state, 'debug_url')
  const pages: unknown = await (await fetch(`http://${new URL(debugUrl).host}/json`)).json()
  if (!Array.isArray(pages)) throw new Error('Chrome did not list its pages')
  const socket = new WebSocket(textIn(pages.find((page) => textIn(page, 'type') === 'page'), 'webSocketDebuggerUrl'))
  await once(socket, 'open')
  for (const [id, [type, [x, y], clickCount]] of steps.entries()) {
    const params = { type, x, y, clickCount, button: 'left', buttons: clickCount > 0 && type !== 'mouseReleased' ? 1 : 0 }
    const answered = once(socket, 'message')
    socket.send(JSON.stringify({ id, method: 'Input.dispatchMouseEvent', params }))
    await answered
  }
  socket.close()
}

function once(socket: WebSocket, event: 'open' | 'message'): Promise<void> {
  return new Promise((resolve) => { socket.addEventListener(event, () => { resolve() }, { once: true }) })
}

function textIn(record: unknown, key: string): string {
  const value: unknown = typeof record === 'object' && record !== null ? Reflect.get(record, key) : undefined
  if (typeof value !== 'string') throw new Error(`expected ${key}`)
  return value
}
