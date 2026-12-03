import { defineConfig, loadEnv } from 'vite'
import { parseConfig } from './src/guestbook/model.ts'
import { parkPlugin } from './server/park-server.mjs'
import { tetrisPlugin } from './server/tetris-server.mjs'
import { loadDevHttps } from './server/dev-https.mjs'
import { pagesBase } from './server/pages-config.mjs'

export default defineConfig(({ command, isPreview, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const keys = [env.VITE_SUPABASE_PUBLISHABLE_KEY, env.VITE_SUPABASE_ANON_KEY].filter(Boolean)
  if ((env.VITE_SUPABASE_URL || keys.length) &&
      (!keys.length || keys.some(key => !parseConfig(env.VITE_SUPABASE_URL, key)))) {
    throw new Error('Supabase 설정을 확인해 주세요: HTTPS Project URL과 브라우저용 publishable/anon 키만 사용할 수 있습니다. secret/service_role 키는 사용할 수 없습니다.')
  }
  return {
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
