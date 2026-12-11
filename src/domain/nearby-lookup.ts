import type { LocationCoordinates } from '@mobile-core/location'

export type NearbyCategory = 'police' | 'medical' | 'fire' | 'traffic' | 'location' | 'government' | 'social-security' | 'legal' | 'market' | 'petition' | 'medical-insurance' | 'tax' | 'housing-fund' | 'immigration'
export type NearbyCursor = { radiusM: 8000 | 15000 | 30000 | 50000 | 80000 | 120000; afterDistanceM?: number; afterPlaceId?: string }
export type InstitutionTag = { label: string; kind: 'grade' | 'specialty' | 'feature' | 'type'; sourceUrl?: string }
export type NearbyPlace = {
  id: string; name: string; address: string; distanceM: number; kind: string; phone: string; emergencyType?: 'adult' | 'pediatric' | 'general'; phonePurpose?: string; phoneSourceUrl?: string; phonePublishedOn?: string; tags?: InstitutionTag[]
}
export type NearbyResult = {
  address: string; area?: string; landmark?: { name: string; relation: 'inside' | 'nearby'; distanceM: number }
  places: NearbyPlace[]; nearestWithoutPhoneM?: number; partial: boolean; nearbyUnavailable?: boolean; searchLimited?: boolean; nameLookup?: boolean; radiusM: number; nextCursor?: NearbyCursor
}
export type OriginSuggestion = LocationCoordinates & { id: string; name: string; address: string }

function localDevEndpoint() {
  // #ifdef H5
  if (import.meta.env.DEV && typeof window !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) {
    return window.location.origin + '/api/civic-nearby'
  }
  // #endif
  return ''
}
const localEndpoint = localDevEndpoint()
// Injected by the host Vite config for H5, WeChat and Harmony/Vapor alike.
declare const __CIVIC_NEARBY_ENDPOINT__: string
declare const __CIVIC_NEARBY_PUBLIC_KEY__: string
export const lookupEndpoint = localEndpoint || __CIVIC_NEARBY_ENDPOINT__
const lookupPublicKey = __CIVIC_NEARBY_PUBLIC_KEY__

export function devLookupReady(): Promise<boolean> {
  if (!localEndpoint || lookupEndpoint !== localEndpoint) return Promise.resolve(true)
  return new Promise(resolve => {
    uni.request({
      url: localEndpoint, method: 'GET', timeout: 3500,
      success: ({ statusCode }) => resolve(statusCode === 204),
      fail: () => resolve(false)
    })
  })
}
export const directoryHeadings: Partial<Record<NearbyCategory, string>> = {
  police: '附近公安机构',
  medical: '附近医疗机构',
  fire: '附近消防救援机构',
  traffic: '附近交警机构',
  government: '附近政务服务中心',
  'social-security': '附近人社服务机构',
  legal: '附近公共法律服务机构',
  market: '附近市场监管机构',
  petition: '附近信访接待机构',
  'medical-insurance': '附近医保服务机构',
  tax: '附近办税服务厅',
  'housing-fund': '附近公积金服务网点',
  immigration: '附近出入境办证大厅'
}

const channelCategories: Record<string, NearbyCategory> = {
  'police-110': 'police',
  'medical-120': 'medical',
  'fire-119': 'fire',
  'traffic-122': 'traffic',
  'government-12345': 'government',
  'social-security-12333': 'social-security',
  'legal-12348': 'legal',
  'consumer-complaint': 'market',
  'market-report': 'market',
  'medical-insurance': 'medical-insurance',
  'tax-service': 'tax',
  'housing-fund': 'housing-fund',
  'immigration-service': 'immigration'
}
export const lookupCategory = (id: string): NearbyCategory | undefined => channelCategories[id]

export function accurateEnough(point: LocationCoordinates) {
  return typeof point.accuracyM === 'number' && Number.isFinite(point.accuracyM)
    && point.accuracyM >= 0 && point.accuracyM <= 100
}

function requestLookup(data: Record<string, unknown>) {
  return new Promise<unknown>((resolve, reject) => {
    if (!/^(https:\/\/[^\s]+|http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\/[^\s]+)$/.test(lookupEndpoint)) {
      reject(new Error('位置服务尚未配置。')); return
    }
    uni.request({
      url: lookupEndpoint, method: 'POST', timeout: 22_000,
      header: { 'content-type': 'application/json', ...(lookupPublicKey && lookupEndpoint !== localEndpoint
        ? { apikey: lookupPublicKey, authorization: 'Bearer ' + lookupPublicKey } : {}) }, data,
      success(result) {
        if (result.statusCode === 200 && result.data) { resolve(result.data); return }
        const body = result.data as { code?: string; window?: 'minute' | 'day'; retryAfter?: number } | undefined
        if (result.statusCode === 503 && body?.code === 'NOT_CONFIGURED') {
          reject(new Error('地图数据未接通，暂时无法查询。')); return
        }
        if (result.statusCode === 429) {
          const wait = Object.entries(result.header || {}).find(([key]) => key.toLowerCase() === 'retry-after')?.[1]
          const seconds = Number(body?.retryAfter ?? wait)
          if (body?.window === 'day') {
            reject(new Error('今天的附近查询额度已用完（北京时间每天 8:00 恢复）。热线仍可使用。')); return
          }
          reject(new Error(Number.isInteger(seconds) && seconds > 0 && seconds <= 120
            ? '查询较多，请在约 ' + seconds + ' 秒后重试。' : '查询较多，请稍后再试。'))
          return
        }
        if (result.statusCode === 401 || result.statusCode === 403) {
          reject(new Error('当前访问未获地图服务许可。')); return
        }
        if (result.statusCode === 504 || body?.code === 'UPSTREAM_TIMEOUT') {
          reject(new Error('地图查询超时，请重试。')); return
        }
        if (body?.code === 'UPSTREAM_UNREACHABLE') {
          reject(new Error('暂时连不上地图服务，请稍后重试。')); return
        }
        reject(new Error('地图服务未能返回结果，请稍后重试。'))
      },
      fail: error => reject(new Error(/timeout|timed?\s*out/i.test(error.errMsg || '')
        ? '地图查询超时，请重试。' : '未能连接地图服务，请检查网络后重试。'))
    })
  })
}

function lookupPoint(point: LocationCoordinates) {
  return { longitude: Number(point.longitude.toFixed(6)), latitude: Number(point.latitude.toFixed(6)) }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function finiteDistance(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}
function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}
function validCursor(value: unknown): value is NearbyCursor {
  if (!isRecord(value) || typeof value.radiusM !== 'number' || ![8000, 15000, 30000, 50000, 80000, 120000].includes(value.radiusM)) return false
  // A wider ring has only a distance boundary; the POI ID is for ties within a page.
  if (value.afterDistanceM === undefined) return value.afterPlaceId === undefined
  if (!finiteDistance(value.afterDistanceM) || !Number.isInteger(value.afterDistanceM) || value.afterDistanceM > value.radiusM) return false
  return value.afterPlaceId === undefined || (typeof value.afterPlaceId === 'string' && value.afterPlaceId.length > 0 && value.afterPlaceId.length <= 80)
}
function isTag(value: unknown): value is InstitutionTag {
  return isRecord(value) && !!optionalText(value.label)
    && (value.kind === 'grade' || value.kind === 'specialty' || value.kind === 'feature' || value.kind === 'type')
}
function normalizePlace(value: unknown): NearbyPlace | undefined {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id || typeof value.name !== 'string' || !value.name.trim()
    || !finiteDistance(value.distanceM)
    || /建设中|筹建中|规划中|未启用|暂未开放|已关闭/.test(value.name)
    || typeof value.phone !== 'string' || !/^(?:0\d{9,11}|1[3-9]\d{9}|[48]00\d{7})$/.test(value.phone)) return
  const source = optionalText(value.phoneSourceUrl)
  const phoneSourceUrl = source && (/^https:\/\/[a-z0-9.-]+\.gov\.cn\//i.test(source) || source === 'https://news.hubeidaily.net/mobile/c_2245062.html') ? source : undefined
  const type = value.emergencyType
  return {
    id: value.id, name: value.name, distanceM: value.distanceM, phone: value.phone,
    address: optionalText(value.address) || '', kind: optionalText(value.kind) || '',
    emergencyType: type === 'adult' || type === 'pediatric' || type === 'general' ? type : undefined,
    phonePurpose: optionalText(value.phonePurpose), phoneSourceUrl,
    phonePublishedOn: phoneSourceUrl && typeof value.phonePublishedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.phonePublishedOn) ? value.phonePublishedOn : undefined,
    tags: Array.isArray(value.tags) ? value.tags.filter(isTag) : undefined
  }
}
export async function lookupNearby(point: LocationCoordinates, category: NearbyCategory, cursor?: NearbyCursor, query?: string): Promise<NearbyResult> {
  const data = await requestLookup({ ...lookupPoint(point), category, ...(cursor || {}), ...(query ? { query } : {}) })
  if (!isRecord(data) || typeof data.address !== 'string' || !finiteDistance(data.radiusM) || !Array.isArray(data.places)) throw new Error('未能读取附近机构，请重试。')
  const places = data.places.map(normalizePlace).filter((place): place is NearbyPlace => Boolean(place)).sort((a, b) => a.distanceM - b.distanceM)
  const landmark = data.landmark
  return {
    address: data.address, area: optionalText(data.area), places, radiusM: data.radiusM,
    nextCursor: validCursor(data.nextCursor) ? data.nextCursor : undefined,
    nearestWithoutPhoneM: finiteDistance(data.nearestWithoutPhoneM) ? data.nearestWithoutPhoneM : undefined,
    partial: data.partial === true || places.length !== data.places.length,
    nearbyUnavailable: data.nearbyUnavailable === true, searchLimited: data.searchLimited === true, nameLookup: data.nameLookup === true,
    landmark: isRecord(landmark) && typeof landmark.name === 'string' && (landmark.relation === 'inside' || landmark.relation === 'nearby')
      && finiteDistance(landmark.distanceM) ? { name: landmark.name, relation: landmark.relation, distanceM: landmark.distanceM } : undefined
  }
}

export async function searchOrigins(query: string, near?: LocationCoordinates): Promise<OriginSuggestion[]> {
  const data = await requestLookup({ action: 'search-origin', query, ...(near ? { near: lookupPoint(near) } : {}) })
  if (!isRecord(data) || !Array.isArray(data.suggestions)) throw new Error('未能读取地点，请重试。')
  return data.suggestions.filter((item): item is OriginSuggestion => isRecord(item) && typeof item.id === 'string' && !!item.id
    && typeof item.name === 'string' && !!item.name.trim() && typeof item.address === 'string'
    && typeof item.longitude === 'number' && Number.isFinite(item.longitude) && Math.abs(item.longitude) <= 180
    && typeof item.latitude === 'number' && Number.isFinite(item.latitude) && Math.abs(item.latitude) <= 90)
}

export function displayDistance(meters: number) {
  return meters < 1000 ? Math.round(meters) + ' 米' : (meters / 1000).toFixed(1) + ' 公里'
}
