import { defineConfig, loadEnv } from 'vite'
import { parseConfig } from './src/guestbook/model.ts'
import { parkPlugin } from './server/park-server.mjs'
import { tetrisPlugin } from './server/tetris-server.mjs'
import { loadDevHttps } from './server/dev-https.mjs'
import { pagesBase } from './server/pages-config.mjs'

export default defineConfig(({ command, isPreview, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const connection = parseConfig(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY) ??
    parseConfig(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
  if (!connection) console.warn('Supabase 공개 연결 설정이 없어 방명록은 연결 준비 상태로 열립니다. 사이트 빌드와 배포는 계속합니다.')
  return {
    // Supabase values are exposed only through the validated definitions below.
    envPrefix: 'VITE_PUBLIC_',
    // Invalid/privileged keys are replaced before bundling, never shipped.
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(connection?.url ?? ''),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(connection?.key ?? ''),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(''),
    },
    // Relative production paths work at both / and /repository/. The Pages
    // workflow supplies its exact base path, including custom-domain sites.
    base: command === 'build' ? pagesBase(env.VITE_BASE_PATH) : '/',
    plugins: [parkPlugin(), tetrisPlugin()],
    server: {
      host: '0.0.0.0',
      https: command === 'serve' && !isPreview ? loadDevHttps() : undefined,
      fs: {
        // Preserve Vite's existing secret-file defaults, then block local HTTPS folders.
        deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**', '**/.certs/**', '**/.tools/**'],
      },
    },
    preview: { host: '0.0.0.0' },
  }
})
