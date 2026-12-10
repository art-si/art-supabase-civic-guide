import type { Plugin } from 'vite'

type CreateHandler = (options: {
  key: string
  securityCode: string
  allowedOrigins: readonly string[]
  reserve: () => boolean
}) => (request: Request) => Promise<Response>

const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

/** Keep the credential-bearing SDK transport on this dev machine. */
export function civicAmapJsDev(createHandler: CreateHandler, readConfig: () => { key: string; securityCode: string }): Plugin {
  let slot = -1, count = 0
  const reserve = () => {
    const minute = Math.floor(Date.now() / 60000)
    if (slot !== minute) { slot = minute; count = 0 }
    return count++ < 60
  }

  return {
    name: 'civic-amap-js-loopback',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/_AMapService/')) return next()
        const fail = (status: number, code: string) => {
          res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
          res.end(JSON.stringify({ code }))
        }
        const host = req.headers.host || ''
        if (!loopback.has(req.socket.remoteAddress || '') || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host))
          return fail(403, 'MAP_ORIGIN_DENIED')
        try {
          const origin = 'http://' + host
          const headers = new Headers()
          for (const label of ['origin', 'referer', 'sec-fetch-site']) {
            const value = req.headers[label]
            if (typeof value === 'string') headers.set(label, value)
          }
          const handler = createHandler({ ...readConfig(), allowedOrigins: [origin], reserve })
          const reply = await handler(new Request(new URL(req.url, origin), { method: req.method, headers }))
          res.writeHead(reply.status, Object.fromEntries(reply.headers))
          res.end(Buffer.from(await reply.arrayBuffer()))
        } catch {
          if (!res.headersSent) fail(502, 'MAP_UNAVAILABLE')
          else res.end()
        }
      })
    }
  }
}
