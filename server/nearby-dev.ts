import type { Plugin } from 'vite'

const route = '/api/civic-nearby'
const loopbackPeers = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
type Remote = { endpoint: string; publicKey: string }
export const civicEdgeProjectRef = (endpoint: string) => endpoint.match(/^https:\/\/([a-z0-9]{20})\.supabase\.co\/functions\/v1\/civic-nearby$/)?.[1]

/** Local H5 transport only. All queries and quotas use the configured Supabase Edge function. */
export function civicNearbyDev(readRemote: () => Remote): Plugin {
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
        let remote: Remote
        try { remote = readRemote() } catch { return error(503, 'NOT_CONFIGURED') }
        const { endpoint, publicKey } = remote
        if (!civicEdgeProjectRef(endpoint) || !publicKey) return error(503, 'NOT_CONFIGURED')
        if (req.method === 'GET') {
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
          // Provider scans can take 6.5s, before transport, quota and cold starts.
          const timeout = AbortSignal.timeout(18_000)
          const response = await fetch(endpoint, {
            method: 'POST', redirect: 'error', signal: timeout,
            headers: { 'Content-Type': 'application/json', apikey: publicKey, Authorization: 'Bearer ' + publicKey },
            body: Buffer.concat(chunks).toString('utf8')
          })
          const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
          const retryAfter = response.headers.get('retry-after')
          if (retryAfter) headers['Retry-After'] = retryAfter
          const body = await response.text()
          res.writeHead(response.status, headers)
          res.end(body)
        } catch (cause) {
          // Do not log coordinates or turn a truncated upstream body into a 200.
          const expired = cause instanceof Error && ['AbortError', 'TimeoutError'].includes(cause.name)
          if (!res.headersSent) error(expired ? 504 : 502, expired ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE')
          else res.end()
        }
      })
    }
  }
}
