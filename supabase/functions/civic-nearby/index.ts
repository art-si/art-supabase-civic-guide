import { createAmapStaticMap } from '../_shared/mobile-pro/amap-static.ts'
import { createAmapWebService } from '../_shared/mobile-pro/amap.ts'
import { createNearbyHandler, parseBudgetDecision } from './handler.ts'

const mapOptions = { apiKey: Deno.env.get('CIVIC_AMAP_WEB_SERVICE_KEY') || '' }
const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
Deno.serve(createNearbyHandler({
  map: createAmapWebService(mapOptions), staticMap: createAmapStaticMap(mapOptions),
  allowedOrigins: (Deno.env.get('CIVIC_NEARBY_ORIGINS') || '').split(',').map(s => s.trim()).filter(Boolean),
  async claimBudget() {
    if (!supabaseUrl || !serviceKey) throw new Error('Budget service unavailable')
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/civic_nearby_claim_budget_v2`, {
      method: 'POST', headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' }, body: '{}'
    })
    if (!response.ok) throw new Error('Budget service unavailable')
    return parseBudgetDecision(await response.json())
  }
}))
