import { networkInterfaces } from 'node:os'
import { ParkWorld } from './park-world.mjs'

export function parkMiddleware({ world = new ParkWorld(), hostPort = 5173 } = {}) {
  const streams = new Map()
  let previous = Date.now()
  const timer = setInterval(() => {
    const now = Date.now(); world.tick((now - previous) / 1000); previous = now
    const payload = `data: ${JSON.stringify(world.snapshot())}\n\n`
    for (const [token, response] of streams) {
      if (!world.sessions.has(token)) { response.write('event: expired\ndata: {}\n\n'); response.end(); streams.delete(token); continue }
      if (response.writableLength > 128 * 1024) { response.destroy(); streams.delete(token); continue }
      response.write(payload)
    }
  }, 50)
  timer.unref()
  const json = (res, code, value) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)) }
  async function body(req) {
    let text = ''
    for await (const chunk of req) { text += chunk; if (text.length > 2048) throw new Error('요청이 너무 큽니다.') }
    try { return JSON.parse(text) } catch { throw new Error('잘못된 요청입니다.') }
  }
  const middleware = async (req, res, next) => {
    const url = new URL(req.url, 'http://localhost')
    if (!url.pathname.startsWith('/api/park/')) return next()
    // Mutations only originate from pages on this host. No cross-origin sharing.
    const origin = req.headers.origin
    if (origin) {
      try { if (new URL(origin).host !== req.headers.host) return json(res, 403, { error: '같은 주소에서 접속해 주세요.' }) }
      catch { return json(res, 403, { error: '같은 주소에서 접속해 주세요.' }) }
    }
    try {
      if (url.pathname === '/api/park/info' && req.method === 'GET') {
        const port = req.socket.localPort ?? hostPort
        const protocol = req.socket.encrypted ? 'https' : 'http'
        const urls = Object.values(networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => `${protocol}://${i.address}:${port}/#park`)
        return json(res, 200, { urls })
      }
      if (url.pathname === '/api/park/join' && req.method === 'POST') return json(res, 200, world.join((await body(req)).nickname))
      const token = url.searchParams.get('token') ?? req.headers.authorization?.replace(/^Bearer /, '')
      if (!token || !world.sessions.has(token)) return json(res, 401, { error: '연결이 만료되었습니다. 다시 입장해 주세요.' })
      if (url.pathname === '/api/park/events' && req.method === 'GET') {
        const session = world.session(token), old = streams.get(token); old?.end()
        session.connected = true; session.lastSeen = Date.now()
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' })
        res.write(`data: ${JSON.stringify(world.snapshot())}\n\n`); streams.set(token, res)
        res.on('close', () => { if (streams.get(token) === res) { streams.delete(token); session.connected = false; session.lastSeen = Date.now(); session.input = { x: 0, z: 0 } } })
        return
      }
      if (url.pathname === '/api/park/action' && req.method === 'POST') return json(res, 200, world.command(token, await body(req)))
      if (url.pathname === '/api/park/leave' && req.method === 'POST') { streams.get(token)?.end(); streams.delete(token); world.leave(token); return json(res, 200, { ok: true }) }
      json(res, 404, { error: '요청을 찾지 못했습니다.' })
    } catch (error) { json(res, 400, { error: error.message ?? '요청을 처리하지 못했습니다.' }) }
  }
  return { middleware, world, close() { clearInterval(timer); for (const response of streams.values()) response.end(); streams.clear() } }
}

export function parkPlugin() {
  return { name: 'local-multiplayer-park',
    configureServer(server) { const park = parkMiddleware(); server.middlewares.use(park.middleware); server.httpServer?.once('close', park.close) },
    configurePreviewServer(server) { const park = parkMiddleware(); server.middlewares.use(park.middleware); server.httpServer.once('close', park.close) },
  }
}
