import { createAmapStaticMap } from '../_shared/mobile-pro/amap-static.ts'
import { createAmapWebService } from '../_shared/mobile-pro/amap.ts'
import { createNearbyHandler } from './handler.ts'

const mapOptions = { apiKey: Deno.env.get('CIVIC_AMAP_WEB_SERVICE_KEY') || '' }
Deno.serve(createNearbyHandler({
  map: createAmapWebService(mapOptions), staticMap: createAmapStaticMap(mapOptions),
  allowedOrigins: (Deno.env.get('CIVIC_NEARBY_ORIGINS') || '').split(',').map(s => s.trim()).filter(Boolean)
}))
