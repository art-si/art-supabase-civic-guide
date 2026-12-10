import { defineConfig, loadEnv } from 'vite'
import { loadMobilePro } from 'supabase-mobile-pro/scripts/consumer.mjs'
import { civicNearbyDev } from './server/nearby-dev.ts'
import { civicAmapJsDev } from './server/amap-js-dev.ts'

export default defineConfig(async ({ command, mode }) => {
  const root = import.meta.dirname
  for (const [name, value] of Object.entries(loadEnv(mode, root, 'VITE_'))) {
    if (value && /(?:AMAP.*SECURITY|AMAP.*WEB_SERVICE_KEY)/i.test(name))
      throw new Error(name + ' 必须是后端环境变量，不能添加 VITE_ 前缀。')
  }
  const { createMobileViteConfig, loadMobileAmapWebService, loadMobileAmapJsHandler } = await loadMobilePro(root)
  const config = createMobileViteConfig(root)
  if (command === 'serve' && process.env.UNI_PLATFORM === 'h5') {
    const { createAmapJsHandler } = await loadMobileAmapJsHandler()
    config.plugins.push(civicAmapJsDev(createAmapJsHandler, () => ({
      key: loadEnv(mode, root, 'VITE_CIVIC_AMAP_JS_KEY').VITE_CIVIC_AMAP_JS_KEY || '',
      securityCode: loadEnv(mode, root, 'CIVIC_AMAP_SECURITY_JS_CODE').CIVIC_AMAP_SECURITY_JS_CODE || ''
    })))
    // The map integration stays in the Vite dev server, never in browser code.
    const { createAmapWebService, createAmapStaticMap } = await loadMobileAmapWebService()
    let lastKey = ''
    const services = (apiKey: string) => ({ map: createAmapWebService({ apiKey }), staticMap: createAmapStaticMap({ apiKey }) })
    let current = services(lastKey)
    config.plugins.push(civicNearbyDev(() => {
      const key = loadEnv(mode, root, 'CIVIC_AMAP_WEB_SERVICE_KEY').CIVIC_AMAP_WEB_SERVICE_KEY || ''
      if (key !== lastKey) {
        current = services(key)
        lastKey = key
      }
      return current
    }))
  }
  return config
})
