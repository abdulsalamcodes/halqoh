// Drives the local Chrome over its DevTools protocol: open a page, run code
// in it, save a PNG. Used by scripts/fliers.mjs.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
export const wait = ms => new Promise(r => setTimeout(r, ms))

export async function openChrome() {
  if (!existsSync(CHROME)) throw new Error('Chrome not found; set CHROME=/path/to/chrome')
  const profile = mkdtempSync(join(tmpdir(), 'maqsid-chrome-'))
  const proc = spawn(CHROME, ['--headless=new', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'])
  const wsUrl = await new Promise((ok, no) => {
    let log = ''
    proc.stderr.on('data', d => { log += d; const m = log.match(/ws:\/\/\S+/); if (m) ok(m[0]) })
    proc.on('exit', () => no(new Error('Chrome closed early')))
  })
  const ws = new WebSocket(wsUrl)
  await new Promise(r => ws.addEventListener('open', r))
  let n = 0
  const waiting = new Map()
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data)
    const w = waiting.get(m.id)
    if (!w) return
    waiting.delete(m.id)
    m.error ? w.no(new Error(m.error.message)) : w.ok(m.result)
  })
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    waiting.set(++n, { ok, no })
    ws.send(JSON.stringify({ id: n, method, params, sessionId }))
  })

  return {
    async page({ width, height, scale = 1, mobile = false }) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
      const to = (m, p) => send(m, p, sessionId)
      await to('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile })
      const run = async code => {
        const r = await to('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true })
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'page error')
        return r.result.value
      }
      return {
        run,
        async goto(url) {
          await to('Page.navigate', { url })
          for (let i = 0; i < 100; i++) {
            await wait(100)
            if (await run('return document.readyState === "complete" && location.href !== "about:blank"').catch(() => false)) break
          }
          await this.settle()
        },
        async write(html) {
          const { frameTree } = await to('Page.getFrameTree')
          await to('Page.setDocumentContent', { frameId: frameTree.frame.id, html })
          await run('await Promise.all([...document.querySelectorAll("link[rel=stylesheet]")].map(l => l.sheet || new Promise(r => { l.onload = l.onerror = r })))')
          await this.settle()
        },
        async settle() {
          await run('await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {})))')
          await wait(300)
        },
        async png(file) { // also returns the image
          const { data } = await to('Page.captureScreenshot', { format: 'png' })
          const image = Buffer.from(data, 'base64')
          if (file) writeFileSync(file, image)
          return image
        },
      }
    },
    async close() {
      const gone = new Promise(r => proc.on('exit', r))
      const kill = setTimeout(() => proc.kill('SIGKILL'), 3000) // it doesn't always quit when asked
      send('Browser.close').catch(() => {})
      await gone
      clearTimeout(kill)
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
    },
  }
}
