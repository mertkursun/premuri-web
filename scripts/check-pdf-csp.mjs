// Serves the built dist/ with the Content-Security-Policy of render.yaml and makes both PDF reports in headless Chrome.
// Run `npm run build` first. Needs an installed Chrome (or CHROME_PATH); not part of the build, Render has no browser.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'

const DIST = join(import.meta.dirname, '..', 'dist')
const WASM = " 'wasm-unsafe-eval'"
/* yoga first fetches its own embedded data: URL and, when refused, decodes the same bytes itself: nothing to allow. */
const HARMLESS = 'connect-src data'
const TIMEOUT_MS = 60_000
const FILES = ['patient.pdf', 'org.pdf']
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.json': 'application/json', '.wasm': 'application/wasm' }
const CHROMES = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium']

function fail(message) {
  throw new Error(message)
}

function readPolicy() {
  const blueprint = readFileSync(join(DIST, '..', 'render.yaml'), 'utf8')
  const found = [...blueprint.matchAll(/- path: (\S+)\s+name: Content-Security-Policy\s+value: "([^"]+)"/g)]
  if (found.length !== 1 || found[0][1] !== '/*') fail('render.yaml must hold exactly one Content-Security-Policy, for /*')
  return found[0][2]
}

/** Runs in the page as a script of the site itself: code sent through DevTools could be exempt from the policy. */
const pageScript = (chunk) => `
const violations = []
document.addEventListener('securitypolicyviolation', (e) => violations.push(e.effectiveDirective + ' ' + e.blockedURI))
const common = { orgName: 'Sarmaşık Evde Bakım', title: 'Durum raporu', note: 'Kaçırıldı bir tahmindir.', footer: 'Premuri', locale: 'tr' }
const lines = Array.from({ length: 80 }, (_, i) => ['Şükrü Öztürk ' + i, 'SE-1', '180'])
const save = (name, blob) => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
}
try {
  const { patientPdf, orgPdf } = await import('/assets/${chunk}')
  save('${FILES[0]}', await patientPdf({ ...common, patient: 'Hatice Yıldırım', meta: 'Kasım 2026', groups: [{ id: 'doses', title: 'Dozlar', facts: [{ id: 'missed', label: 'Kaçırıldı (tahmini)', value: '5' }] }] }))
  save('${FILES[1]}', await orgPdf({ ...common, meta: 'Kasım 2026 · 80 hasta', header: ['Hasta', 'Kurum no', 'Planlanan'], lines }))
  window.smoke = { error: null, violations }
} catch (error) {
  window.smoke = { error: String(error), violations }
}`

function serve(policy) {
  const chunk = readdirSync(join(DIST, 'assets')).find((name) => /^renderPdf-.*\.js$/.test(name)) ?? fail('dist/ has no renderPdf chunk; run npm run build')
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname))
    const headers = { 'Content-Security-Policy': policy, 'X-Content-Type-Options': 'nosniff' }
    if (path === '/smoke.js') return response.writeHead(200, { ...headers, 'Content-Type': TYPES['.js'] }).end(pageScript(chunk))
    const wanted = join(DIST, path)
    const file = existsSync(wanted) && statSync(wanted).isFile() ? wanted : join(DIST, 'index.html')
    response.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file))
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)))
}

async function openChrome(profile) {
  const binary = CHROMES.find((path) => path && existsSync(path)) ?? fail('No Chrome found; set CHROME_PATH')
  /* The page may reach this machine only, never the real Supabase project. */
  const chrome = spawn(binary, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const address = await new Promise((resolve, reject) => {
    let text = ''
    chrome.stderr.on('data', (data) => {
      text += data
      const match = /DevTools listening on (ws:\S+)/.exec(text)
      if (match) resolve(match[1])
    })
    chrome.on('error', reject)
    chrome.on('exit', () => reject(new Error(`Chrome did not start: ${text.slice(-400)}`)))
  })
  const socket = new WebSocket(address)
  await new Promise((resolve, reject) => Object.assign(socket, { onopen: resolve, onerror: () => reject(new Error('No DevTools connection')) }))
  const waiting = new Map()
  let lastId = 0
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data)
    const call = waiting.get(id)
    waiting.delete(id)
    if (error) call?.reject(new Error(error.message))
    else call?.resolve(result)
  }
  const send = (method, params = {}, sessionId = undefined) =>
    new Promise((resolve, reject) => {
      lastId += 1
      waiting.set(lastId, { resolve, reject })
      socket.send(JSON.stringify({ id: lastId, method, params, sessionId }))
    })
  const close = async () => {
    const isGone = new Promise((resolve) => chrome.on('exit', resolve))
    chrome.kill()
    await isGone
  }
  return { send, close }
}

async function until(what, read) {
  const end = Date.now() + TIMEOUT_MS
  while (Date.now() < end) {
    const value = await read()
    if (value) return value
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  return fail(`Timed out: ${what}`)
}

async function makePdfs(policy) {
  const folder = mkdtempSync(join(tmpdir(), 'pdf-csp-'))
  const server = await serve(policy)
  let chrome
  try {
    chrome = await openChrome(join(folder, 'profile'))
    const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true })
    const read = async (expression) => (await chrome.send('Runtime.evaluate', { expression, returnByValue: true }, sessionId)).result.value
    await chrome.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: folder })
    await chrome.send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/console` }, sessionId)
    await until('the console page', () => read("Boolean(document.querySelector('.pc'))"))
    await read("document.head.append(Object.assign(document.createElement('script'), { type: 'module', src: '/smoke.js' }))")
    const outcome = await until('the PDF functions', () => read('window.smoke'))
    if (outcome.error) return { ...outcome, files: [] }
    await until('the downloads', () => FILES.every((name) => existsSync(join(folder, name))))
    return { ...outcome, files: FILES.map((name) => readFileSync(join(folder, name))) }
  } finally {
    await chrome?.close()
    server.close()
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}

function checkFile(bytes, name) {
  const text = bytes.toString('latin1')
  if (!text.startsWith('%PDF-') || !text.trimEnd().endsWith('%%EOF')) fail(`${name} is not a complete PDF`)
  if (!text.includes('Inter-Regular') || !text.includes('/FontFile2')) fail(`${name} does not embed Inter`)
  console.log(`check-pdf-csp: ${name} made, ${bytes.length} bytes, ${(text.match(/\/Type \/Page\b/g) ?? []).length} page(s)`)
}

try {
  const policy = readPolicy()
  const { error, violations, files } = await makePdfs(policy)
  if (error) fail(`no PDF under the render.yaml policy: ${error}; blocked: ${violations.join(', ') || 'nothing reported'}`)
  const blocked = violations.filter((item) => item !== HARMLESS)
  if (blocked.length > 0) fail(`the policy blocked: ${blocked.join(', ')}`)
  files.forEach((bytes, i) => checkFile(bytes, FILES[i]))
  /* Counter-check: if this passes too, either the check is blind or the permission is no longer needed. */
  const strict = await makePdfs(policy.replace(WASM, ''))
  if (!strict.error) fail(`the PDFs also work without${WASM}: remove it from render.yaml`)
  console.log(`check-pdf-csp: without${WASM} it fails as expected (${strict.error.slice(0, 160)})`)
} catch (error) {
  console.error(`check-pdf-csp: ${error.message}`)
  process.exitCode = 1
}
