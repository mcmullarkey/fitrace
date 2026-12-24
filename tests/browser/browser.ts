/** Drives the production build in a real Chrome through the rodney CLI. */
import { execFile, spawn } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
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

export type Phone = {
  readonly js: (expression: string) => Promise<unknown>
  readonly resize: (width: number, height: number) => Promise<void>
  readonly screenshot: (path: string) => Promise<void>
}

export async function onPhone(url: string, use: (phone: Phone) => Promise<void>): Promise<void> {
  const chrome = await connectToPage()
  const js = async (expression: string) => {
    const answer = await chrome.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    return valueIn(valueIn(answer, 'result'), 'value')
  }
  const resize = async (width: number, height: number) => {
    await chrome.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true })
    await js('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))')
  }
  try {
    await resize(390, 664)
    await chrome.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await chrome.send('Page.enable', {})
    const loaded = chrome.next((message) => valueIn(message, 'method') === 'Page.loadEventFired')
    await chrome.send('Page.navigate', { url })
    await loaded
    await use({
      js,
      resize,
      screenshot: async (path) => {
        const image = await chrome.send('Page.captureScreenshot', { format: 'png' })
        await writeFile(path, Buffer.from(textIn(image, 'data'), 'base64'))
      },
    })
  } finally {
    await chrome.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    await chrome.send('Emulation.clearDeviceMetricsOverride', {})
    chrome.close()
  }
}

async function mouse(steps: readonly MouseStep[]): Promise<void> {
  const chrome = await connectToPage()
  for (const [type, [x, y], clickCount] of steps) {
    const buttons = clickCount > 0 && type !== 'mouseReleased' ? 1 : 0
    await chrome.send('Input.dispatchMouseEvent', { type, x, y, clickCount, button: 'left', buttons })
  }
  chrome.close()
}

async function connectToPage() {
  const state: unknown = JSON.parse(await readFile('.rodney/state.json', 'utf8'))
  const debugUrl = textIn(state, 'debug_url')
  const pages: unknown = await (await fetch(`http://${new URL(debugUrl).host}/json`)).json()
  if (!Array.isArray(pages)) throw new Error('Chrome did not list its pages')
  const socket = new WebSocket(textIn(pages.find((page) => textIn(page, 'type') === 'page'), 'webSocketDebuggerUrl'))
  await new Promise((resolve) => { socket.addEventListener('open', resolve, { once: true }) })
  let lastId = 0
  const next = (isWanted: (message: unknown) => boolean) =>
    new Promise<unknown>((resolve) => {
      const listen = ({ data }: MessageEvent) => {
        const message: unknown = JSON.parse(String(data))
        if (!isWanted(message)) return
        socket.removeEventListener('message', listen)
        resolve(message)
      }
      socket.addEventListener('message', listen)
    })
  return {
    next,
    send: async (method: string, params: Record<string, unknown>) => {
      const id = (lastId += 1)
      const answered = next((message) => valueIn(message, 'id') === id)
      socket.send(JSON.stringify({ id, method, params }))
      const answer = await answered
      const error = valueIn(answer, 'error')
      if (error !== undefined) throw new Error(`${method}: ${JSON.stringify(error)}`)
      return valueIn(answer, 'result')
    },
    close: () => { socket.close() },
  }
}

function valueIn(record: unknown, key: string): unknown {
  return typeof record === 'object' && record !== null ? Reflect.get(record, key) : undefined
}

function textIn(record: unknown, key: string): string {
  const value = valueIn(record, key)
  if (typeof value !== 'string') throw new Error(`expected ${key}`)
  return value
}
