import type { StaticMapPoint } from '../supabase/functions/_shared/mobile-pro/amap-static.ts'
import type { AmapWebService } from '../supabase/functions/_shared/mobile-pro/amap.ts'
import type { Plugin } from 'vite'
import { createNearbyHandler } from '../supabase/functions/civic-nearby/handler.ts'

const route = '/api/civic-nearby'
const loopbackPeers = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

/** Local H5 development only. Never expose a developer's provider key on the LAN. */
export function civicNearbyDev(readServices: () => { map: AmapWebService; staticMap: (point: StaticMapPoint) => Promise<string> }): Plugin {
  let currentMap: AmapWebService | undefined
  let handle: ReturnType<typeof createNearbyHandler> | undefined
  return {
    name: 'civic-nearby-loopback', apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.split('?')[0] !== route) return next()
        const error = (status: number, code: string) => {
          res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
          res.end(JSON.stringify({ code }))
        }
        const host = req.headers.host || '', origin = req.headers.origin
        const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/i.test(host)
        if (!localHost || !loopbackPeers.has(req.socket.remoteAddress || '') || req.headers['sec-fetch-site'] === 'cross-site'
          || (origin && origin !== 'http://' + host && origin !== 'https://' + host)) return error(403, 'ORIGIN_DENIED')
        // Do not request the person's location when this development server has no provider.
        if (req.method === 'GET') {
          if (!readServices().map.configured) return error(503, 'NOT_CONFIGURED')
          res.writeHead(204, { 'Cache-Control': 'no-store' })
          return res.end()
        }
        if (req.method !== 'POST') return error(405, 'METHOD_NOT_ALLOWED')
        if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return error(415, 'INVALID_REQUEST')
        try {
          const chunks: Buffer[] = []
          let bytes = 0
          for await (const chunk of req) {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
            bytes += buffer.length
            if (bytes > 512) return error(413, 'BODY_TOO_LARGE')
            chunks.push(buffer)
          }
          // Origin was verified above. Do not forward cookies, location metadata in headers, or arbitrary URLs.
          const { map, staticMap } = readServices()
          if (map !== currentMap || !handle) {
            handle = createNearbyHandler({ map, staticMap, allowedOrigins: ['http://localhost'] })
            currentMap = map
          }
          const response = await handle(new Request('http://localhost' + route, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: Buffer.concat(chunks).toString('utf8')
          }))
          res.writeHead(response.status, Object.fromEntries(response.headers))
          res.end(await response.text())
        } catch {
          if (!res.headersSent) error(502, 'MAP_UNAVAILABLE')
          else res.end()
        }
      })
    }
  }
}
