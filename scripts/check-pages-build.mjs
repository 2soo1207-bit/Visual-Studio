import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import { resolve, relative, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = fileURLToPath(new URL('../', import.meta.url))
const output = resolve(project, process.argv[2] ?? 'dist')
const html = await readFile(join(output, 'index.html'), 'utf8')
const script = html.match(/<script[^>]+src="([^"]+)"/)?.[1]
assert(script, 'dist/index.html must contain a built entry module')
const base = script.slice(0, script.lastIndexOf('assets/'))
assert(base === './' || base.startsWith('/'), 'The built entry must use a local Pages base')
const root = new URL(base === './' ? '/pages-check/' : base, 'https://pages.invalid')

async function asset(url, from = root) {
  const target = new URL(url, from)
  if (target.origin !== root.origin || target.protocol === 'data:') return
  assert(target.pathname.startsWith(root.pathname), `Asset escapes deployment base: ${target.pathname}`)
  const file = resolve(output, decodeURIComponent(target.pathname.slice(root.pathname.length)))
  assert(!relative(output, file).startsWith('..'), 'Asset escapes dist')
  assert((await stat(file)).isFile(), `Missing built asset: ${relative(output, file)}`)
  return { file, url: target }
}

for (const match of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"/g)) await asset(match[1])
const cssFiles = (await readdir(join(output, 'assets'))).filter(name => name.endsWith('.css'))
for (const file of cssFiles) {
  const css = await readFile(join(output, 'assets', file), 'utf8')
  for (const match of css.matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g)) {
    if (!match[1].startsWith('#')) await asset(match[1], new URL(`assets/${file}`, root))
  }
}

let copied = 0
async function checkPublic(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue
    const source = join(folder, entry.name)
    if (entry.isDirectory()) { await checkPublic(source); continue }
    const path = relative(join(project, 'public'), source)
    const built = join(output, path)
    assert.equal((await stat(built)).size, (await stat(source)).size, `Public asset not copied: ${path}`)
    copied++
  }
}
await checkPublic(join(project, 'public'))

async function checkPrivate(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    assert(!/^(?:\.env(?:\..*)?|\.certs|\.tools|\.git)$/.test(entry.name), 'Private configuration must not be deployed')
    assert(!/\.(pem|key|p12|pfx|sqlite)$/i.test(entry.name), 'Certificates, private keys and databases must not be deployed')
    if (entry.isDirectory()) await checkPrivate(join(folder, entry.name))
  }
}
await checkPrivate(output)
const assets = await readdir(join(output, 'assets'))
assert(assets.some(name => /^vision-worker-.*\.js$/.test(name)))
assert(assets.some(name => /^hand-worker-.*\.js$/.test(name)))
assert(assets.some(name => /^object-worker-.*\.js$/.test(name)))
assert(assets.every(name => !/\.ts$/.test(name)), 'Workers must be built JavaScript')
console.log(`PASS Pages HTML/CSS references, ${copied} public assets, compiled workers and private-file exclusion (base ${base})`)
