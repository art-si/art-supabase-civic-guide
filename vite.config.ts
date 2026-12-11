import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import { loadMobilePro } from 'supabase-mobile-pro/scripts/consumer.mjs'
import { civicEdgeProjectRef, civicNearbyDev } from './server/nearby-dev.ts'
import { civicAmapJsDev } from './server/amap-js-dev.ts'

function checkPublicLookup(endpoint: string, publicKey: string) {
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
  const readRemote = () => {
    const modeEnv = loadEnv(mode, root, 'VITE_CIVIC_NEARBY_')
    // Resolve a pair, never splice credentials from two modes/projects. Local
    // native, mini-program and LAN builds cannot reach the loopback middleware.
    const env = mode === 'development' && !modeEnv.VITE_CIVIC_NEARBY_ENDPOINT?.trim() && !modeEnv.VITE_CIVIC_NEARBY_PUBLIC_KEY?.trim()
      ? loadEnv('production', root, 'VITE_CIVIC_NEARBY_') : modeEnv
    const endpoint = env.VITE_CIVIC_NEARBY_ENDPOINT?.trim() || ''
    const publicKey = env.VITE_CIVIC_NEARBY_PUBLIC_KEY?.trim() || ''
    if (command === 'build' || endpoint || publicKey) checkPublicLookup(endpoint, publicKey)
    return { endpoint, publicKey }
  }
  const remote = readRemote()
  const manifest = JSON.parse(readFileSync(new URL('./src/manifest.json', import.meta.url), 'utf8'))
  // Only declare getLocation in the manifest after WeChat opens the permission for this AppID.
  const weixinDeviceLocation = manifest['mp-weixin']?.requiredPrivateInfos?.includes('getLocation') === true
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
  return {
    ...config,
    define: {
      ...config.define,
      __CIVIC_WEIXIN_DEVICE_LOCATION__: JSON.stringify(weixinDeviceLocation),
      __CIVIC_NEARBY_ENDPOINT__: JSON.stringify(remote.endpoint),
      __CIVIC_NEARBY_PUBLIC_KEY__: JSON.stringify(remote.publicKey)
    }
  }
})
