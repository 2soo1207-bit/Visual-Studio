import assert from 'node:assert/strict'
import { X509Certificate, createPublicKey } from 'node:crypto'
import { readFileSync, statSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import configFactory from '../vite.config.ts'
import { loadDevHttps, localIPv4Addresses, certificateFile, privateKeyFile, caDirectory } from '../server/dev-https.mjs'
import { parkMiddleware } from '../server/park-server.mjs'

const { cert, key } = loadDevHttps()
const certificate = new X509Certificate(cert), ca = new X509Certificate(readFileSync(join(caDirectory, 'rootCA.pem')))
assert(ca.ca)
assert(certificate.verify(ca.publicKey), 'certificate is signed by this project CA')
assert(certificate.publicKey.export({ type: 'spki', format: 'der' }).equals(createPublicKey(key).export({ type: 'spki', format: 'der' })), 'server key matches certificate')
assert(certificate.checkHost('localhost'))
for (const ip of ['127.0.0.1', '::1', ...localIPv4Addresses()]) assert(certificate.checkIP(ip), `SAN covers ${ip}`)
assert(Date.parse(certificate.validFrom) <= Date.now() && Date.parse(certificate.validTo) > Date.now())
if (process.platform !== 'win32') {
  assert.equal(statSync(privateKeyFile).mode & 0o777, 0o600)
  assert.equal(statSync(join(caDirectory, 'rootCA-key.pem')).mode & 0o777, 0o600)
}
assert.deepEqual(localIPv4Addresses({ lo: [{ family: 'IPv4', internal: true, address: '127.0.0.1' }], en: [{ family: 'IPv4', internal: false, address: '192.168.0.12' }, { family: 'IPv6', internal: false, address: '::1' }, { family: 'IPv4', internal: false, address: '192.168.0.12' }] }), ['192.168.0.12'])
console.log('PASS TLS: local IP SANs, CA signature, key match, validity, private-key permissions')

const dev = configFactory({ command: 'serve', mode: 'development', isPreview: false })
const build = configFactory({ command: 'build', mode: 'production', isPreview: false })
const preview = configFactory({ command: 'serve', mode: 'production', isPreview: true })
assert.equal(dev.server.host, '0.0.0.0');assert(dev.server.https.cert.equals(cert))
assert(dev.server.fs.deny.includes('**/.certs/**') && dev.server.fs.deny.includes('**/.tools/**'))
assert(dev.server.fs.deny.includes('.env') && dev.server.fs.deny.includes('**/.git/**'))
assert.deepEqual(dev.plugins.map(p => p.name), ['local-multiplayer-park', 'persistent-tetris-leaderboard'])
assert.equal(build.server.https, undefined, 'production build does not require local TLS material')
assert.equal(preview.preview.host, '0.0.0.0');assert.equal(preview.server.https, undefined)
assert(!certificateFile.includes('/public/'))
assert(!readdirSync(new URL('../public/', import.meta.url), { recursive: true }).some(file => /\.(pem|key|p12|pfx)$/i.test(file)))

const directory = mkdtempSync(join(tmpdir(), 'dev-https-ignore-'))
try {
  writeFileSync(join(directory, '.gitignore'), readFileSync(new URL('../.gitignore', import.meta.url)))
  execFileSync('git', ['init', '--quiet', directory])
  const ignored = ['.certs/dev.pem', '.certs/dev-key.pem', '.certs/ca/rootCA-key.pem', '.tools/mkcert']
  const result = execFileSync('git', ['-C', directory, 'check-ignore', '--stdin'], { input: ignored.join('\n') + '\n', encoding: 'utf8' }).trim().split('\n')
  assert.deepEqual(result, ignored)
} finally { rmSync(directory, { recursive: true, force: true }) }
console.log('PASS configuration: HTTPS and LAN binding, existing plugins/preview, blocked files, Git exclusion')

const park = parkMiddleware()
try {
  for (const encrypted of [false, true]) {
    let payload
    await park.middleware({ url: '/api/park/info', method: 'GET', headers: {}, socket: { encrypted, localPort: 5173 } }, { writeHead() {}, end(body) { payload = JSON.parse(body) } }, () => assert.fail('request was not handled'))
    assert(payload.urls.length)
    assert(payload.urls.every(url => url.startsWith(encrypted ? 'https://' : 'http://')))
  }
} finally { park.close() }
console.log('PASS park invitation URLs: HTTP/HTTPS follows the existing connection; no server started')
