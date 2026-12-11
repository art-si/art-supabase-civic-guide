import { defineConfig, loadEnv } from 'vite'
import { loadMobilePro } from 'supabase-mobile-pro/scripts/consumer.mjs'
import { civicEdgeProjectRef, civicNearbyDev } from './server/nearby-dev.ts'
import { civicAmapJsDev } from './server/amap-js-dev.ts'

function checkPublicLookup(endpoint: string, publicKey: string) {
  if (!endpoint && !publicKey) return
  const projectRef = civicEdgeProjectRef(endpoint)
  try {
    const encoded = publicKey.split('.')[1]
    const claims = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
    if (projectRef && claims.role === 'anon' && claims.ref === projectRef) return
  } catch { /* Fail closed for service role, secret keys, and mismatched projects. */ }
  throw new Error('Civic 附近查询必须配置同一 Supabase 项目的 HTTPS Edge 地址和公开 anon JWT。')
}

export default defineConfig(async ({ command, mode }) => {
  const root = import.meta.dirname
  for (const [name, value] of Object.entries(loadEnv(mode, root, 'VITE_'))) {
    if (value && /(?:AMAP.*SECURITY|AMAP.*WEB_SERVICE_KEY)/i.test(name))
      throw new Error(name + ' 必须是后端环境变量，不能添加 VITE_ 前缀。')
  }
  const current = loadEnv(mode, root, 'VITE_CIVIC_NEARBY_')
  const readRemote = () => {
    const modeEnv = loadEnv(mode, root, 'VITE_CIVIC_NEARBY_')
    const release = loadEnv('production', root, 'VITE_CIVIC_NEARBY_')
    const endpoint = (modeEnv.VITE_CIVIC_NEARBY_ENDPOINT || release.VITE_CIVIC_NEARBY_ENDPOINT || '').trim()
    const publicKey = (modeEnv.VITE_CIVIC_NEARBY_PUBLIC_KEY || release.VITE_CIVIC_NEARBY_PUBLIC_KEY || '').trim()
    checkPublicLookup(endpoint, publicKey)
    return { endpoint, publicKey }
  }
  checkPublicLookup(current.VITE_CIVIC_NEARBY_ENDPOINT?.trim() || '', current.VITE_CIVIC_NEARBY_PUBLIC_KEY?.trim() || '')
  const { createMobileViteConfig, loadMobileAmapJsHandler } = await loadMobilePro(root)
  const config = createMobileViteConfig(root)
  if (command === 'serve' && process.env.UNI_PLATFORM === 'h5') {
    const { createAmapJsHandler } = await loadMobileAmapJsHandler()
    config.plugins.push(civicAmapJsDev(createAmapJsHandler, () => ({
      key: loadEnv(mode, root, 'VITE_CIVIC_AMAP_JS_KEY').VITE_CIVIC_AMAP_JS_KEY || '',
      securityCode: loadEnv(mode, root, 'CIVIC_AMAP_SECURITY_JS_CODE').CIVIC_AMAP_SECURITY_JS_CODE || ''
    })))
    config.plugins.push(civicNearbyDev(readRemote))
  }
  return config
})
