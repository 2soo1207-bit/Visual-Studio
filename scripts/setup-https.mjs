import { spawnSync } from 'node:child_process'
import { mkdirSync, chmodSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { certificateDirectory, certificateFile, privateKeyFile, caDirectory, localIPv4Addresses, loadDevHttps } from '../server/dev-https.mjs'

// Use the project's private mkcert binary, or an existing system installation.
const bundled = fileURLToPath(new URL(process.platform === 'win32' ? '../.tools/mkcert.exe' : '../.tools/mkcert', import.meta.url))
const mkcert = process.env.MKCERT_BIN || (existsSync(bundled) ? bundled : 'mkcert')
const args = process.argv.slice(2)
if (args.some(arg => !['--install-ca', '--trust-only'].includes(arg))) {
  console.error('사용법: npm run setup:https [-- --install-ca | -- --trust-only]')
  process.exit(1)
}
function run(parameters) {
  const result = spawnSync(mkcert, parameters, { stdio: 'inherit', env: { ...process.env, CAROOT: caDirectory } })
  if (result.error?.code === 'ENOENT') throw new Error('mkcert를 설치해 주세요: https://github.com/FiloSottile/mkcert#installation (또는 MKCERT_BIN으로 경로 지정)')
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`mkcert 실행에 실패했습니다 (${parameters[0]}). 인증서 신뢰 설치에는 관리자 인증이 필요할 수 있습니다.`)
}
try {
  mkdirSync(certificateDirectory, { recursive: true, mode: 0o700 })
  mkdirSync(caDirectory, { recursive: true, mode: 0o700 })
  if (process.platform !== 'win32') { chmodSync(certificateDirectory, 0o700); chmodSync(caDirectory, 0o700) }
  if (!args.includes('--trust-only')) {
    const ips = localIPv4Addresses()
    run(['-cert-file', certificateFile, '-key-file', privateKeyFile, 'localhost', '127.0.0.1', '::1', ...ips])
    if (process.platform !== 'win32') {
      chmodSync(privateKeyFile, 0o600)
      chmodSync(join(caDirectory, 'rootCA-key.pem'), 0o600)
    }
    loadDevHttps()
    console.log('\nHTTPS 인증서 생성 완료 (서버를 실행하지 않았습니다).')
    console.log('실행: npm run dev')
    for (const ip of ips) console.log(`공유 주소 (기본 포트): https://${ip}:5173/`)
    console.log('포트가 사용 중이면 Vite가 출력하는 실제 Network 주소를 사용하세요.')
  }
  if (args.includes('--install-ca') || args.includes('--trust-only')) {
    if (!existsSync(join(caDirectory, 'rootCA.pem'))) throw new Error('먼저 npm run setup:https로 인증서를 생성해 주세요.')
    run(['-install'])
  } else {
    console.log('이 PC에서 CA 신뢰 등록: npm run setup:https -- --trust-only')
  }
  console.log(`다른 기기에 전달할 공개 CA 인증서: ${join(caDirectory, 'rootCA.pem')}`)
  console.log('dev-key.pem과 rootCA-key.pem은 공유하지 마세요.')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
