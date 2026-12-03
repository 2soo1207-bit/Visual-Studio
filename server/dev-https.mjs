import { readFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { X509Certificate } from 'node:crypto'
import { createSecureContext } from 'node:tls'

export const certificateDirectory = fileURLToPath(new URL('../.certs/', import.meta.url))
export const certificateFile = fileURLToPath(new URL('../.certs/dev.pem', import.meta.url))
export const privateKeyFile = fileURLToPath(new URL('../.certs/dev-key.pem', import.meta.url))
export const caDirectory = fileURLToPath(new URL('../.certs/ca/', import.meta.url))

export function localIPv4Addresses(interfaces = networkInterfaces()) {
  return [...new Set(Object.values(interfaces).flatMap(list => (list ?? [])
    .filter(address => !address.internal && address.family === 'IPv4')
    .map(address => address.address)))].sort()
}

/** Read and validate TLS material without creating or listening on a server. */
export function loadDevHttps() {
  let cert, key
  try { cert = readFileSync(certificateFile); key = readFileSync(privateKeyFile) }
  catch { throw new Error('개발용 HTTPS 인증서가 없습니다. 먼저 npm run setup:https를 실행해 주세요.') }
  const certificate = new X509Certificate(cert)
  if (Date.parse(certificate.validTo) < Date.now() || Date.parse(certificate.validFrom) > Date.now()) {
    throw new Error('개발용 HTTPS 인증서의 유효기간을 확인해 주세요. npm run setup:https로 다시 생성할 수 있습니다.')
  }
  const missing = ['127.0.0.1', '::1', ...localIPv4Addresses()].filter(ip => !certificate.checkIP(ip))
  if (!certificate.checkHost('localhost')) missing.push('localhost')
  if (missing.length) throw new Error(`인증서에 현재 주소가 없습니다: ${missing.join(', ')}. npm run setup:https로 갱신해 주세요.`)
  createSecureContext({ cert, key }) // Also reject mismatched private keys before startup.
  return { cert, key }
}
