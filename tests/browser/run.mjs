// Optional local check. Supply a Chrome/Chromium executable explicitly.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const chrome = process.argv[2]
if (!chrome) throw new Error('Usage: node tests/browser/run.mjs <chrome-executable>')

const root = new URL('../../', import.meta.url)
const dir = mkdtempSync(join(fileURLToPath(root), '.ridgepostmark-browser-'))
const child = spawn(chrome, [
  '--headless=new', '--no-first-run', '--no-default-browser-check',
  '--use-mock-keychain', '--password-store=basic',
  '--disable-background-networking', '--disable-component-update',
  '--disable-sync', '--disable-extensions', '--disable-default-apps',
  '--host-resolver-rules=MAP * ~NOTFOUND',
  '--user-data-dir=' + join(dir, 'profile'), '--remote-debugging-pipe', 'about:blank',
], {
  env: { HOME: dir, TMPDIR: dir, LANG: 'en_US.UTF-8' },
  stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'],
})
child.stderr.resume()
const closed = once(child, 'exit')

// Chrome DevTools over a private pipe. No server or listening port.
let buffer = ''
let id = 0
const pending = new Map()
let loaded
const pageReady = new Promise((resolve) => { loaded = resolve })
child.stdio[4].setEncoding('utf8').on('data', (chunk) => {
  const parts = (buffer + chunk).split('\0')
  buffer = parts.pop()
  for (const part of parts) {
    const msg = JSON.parse(part)
    if (msg.method === 'Page.loadEventFired') loaded()
    if (!msg.id) continue
    const { resolve, reject } = pending.get(msg.id)
    pending.delete(msg.id)
    if (msg.error) reject(new Error(msg.error.message))
    else resolve(msg.result)
  }
})

function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject })
    const request = { id, sessionId, method, params }
    child.stdio[3].write(JSON.stringify(request) + '\0')
  })
}

async function run() {
  await once(child, 'spawn')
  const url = new URL('index.html', root).href
  const { targetInfos } = await send('Target.getTargets')
  const { targetId } = targetInfos.find((target) => target.type === 'page')
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  await send('Page.enable', {}, sessionId)
  await send('Page.navigate', { url }, sessionId)
  await pageReady
  const source = readFileSync(new URL('checks.js', import.meta.url), 'utf8')
  const { exceptionDetails } = await send('Runtime.evaluate', {
    expression: `(async () => {
      ${source}
      await checkEditor()
    })()`,
    awaitPromise: true,
    returnByValue: true,
  }, sessionId)
  if (exceptionDetails) throw new Error(exceptionDetails.exception.description)
}

const timeout = setTimeout(() => child.kill(), 30000)
try {
  await Promise.race([
    run(),
    closed.then(() => { throw new Error('Chrome stopped before the checks finished') }),
  ])
} finally {
  clearTimeout(timeout)
  // Terminate only our own headless process and wait before deleting its profile.
  if (child.pid && child.exitCode === null) child.kill()
  await closed.catch(() => {})
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
}
console.log('PASS · reference, language, panel pixels, export failure and retry')
