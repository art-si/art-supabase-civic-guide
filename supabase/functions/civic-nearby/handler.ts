import type { AmapWebService } from '../_shared/mobile-pro/amap.ts'
import { medicalTypeTags, mergeMedicalTags, verifiedMedicalTags, type MedicalTag } from './medical-labels.ts'
import { nearbyOfficialCampuses, officialCampus, verifiedPediatricEmergency, type EmergencyType } from './medical-directory.ts'
import { publicContactFor, publicContactSeeds } from './public-contacts.ts'

type Service = 'government' | 'social-security' | 'legal' | 'market' | 'petition' | 'medical-insurance' | 'tax' | 'housing-fund' | 'immigration'
type Category = Service | 'fire' | 'traffic' | 'police' | 'medical' | 'location'
type Kind = Exclude<Category, 'medical' | 'location'> | 'hospital' | 'emergency'
type Point = { longitude: number; latitude: number }
type Origin = Point & { id: string; name: string; address: string }
type InstitutionTag = MedicalTag | { label: string; kind: 'type' }
type Place = Origin & { distanceM: number; kind: Kind; phone: string; phonePurpose?: string; phoneSourceUrl?: string; phonePublishedOn?: string; emergencyType?: EmergencyType; tags?: readonly InstitutionTag[] }
type ObjectData = Record<string, unknown>

const radius = 8000
const directoryRadii = [8000, 15000, 30000, 50000, 80000, 120000] as const
type Radius = (typeof directoryRadii)[number]
type Cursor = { radiusM: Radius; afterDistanceM?: number; afterPlaceId?: string }
const hospitalTypes = '090100|090200' // AMap category parents: general and specialist hospitals.
const emergencyTypes = hospitalTypes + '|090400'
const pageSize = 8
const providerPageSize = 25
const medicalDepth = 8 // AMap exposes up to 200 candidates per identical query.
const earthRadiusM = 6_371_008.8
const hospitalName = /(?:医院|医疗(?:保健)?中心|妇幼保健院)(?:(?:[（(]?[^（()）]{0,16}(?:院区|分院|本部|总院|[东西南北]院)[）)]?))?$/
const emergencyName = /(?:急诊(?:科|部|中心|医学科)?|急救中心)$/
const gradeQuery = /^(?:三甲(?:医院)?|三级甲等(?:医院)?)$/
const generalMedicalQuery = /^(?:医院|综合医院|专科医院|儿童医院|儿科|儿科医院|急诊|急诊科|儿科急诊|儿童急诊|小儿急诊|妇幼|妇幼保健院|门诊|急救中心)$/
const normalizedHospitalName = (value: string) => value.normalize('NFKC').replace(/[\s()·—-]|(?:省|市)(?=[\u3400-\u9fff])/g, '')
type Search = { kind: Kind; keyword: string; types: string; name: RegExp }
const civicService = (kind: Service | 'fire' | 'traffic', keyword: string, name: RegExp): Search =>
  ({ kind, keyword, name, types: '130000' })
const namespaces: Record<Category, Search[]> = {
  police: [
    { kind: 'police', keyword: '派出所', types: '130000', name: /派出所(?:[（(]本部[)）])?$/ },
    { kind: 'police', keyword: '公安分局', types: '130000', name: /公安(?:分局|局(?:.{0,32}分局)?)$/ }
  ],
  medical: [],
  fire: [{ kind: 'fire', keyword: '消防救援', types: '130504', name: /消防(?:救援)?(?:服务)?站|消防救援(?:[支大中]队|局)/ }],
  traffic: [civicService('traffic', '交警', /(?:交警|交通警察|交通管理|公安[^;]{0,24}交通).*(?:大队|支队|中队|警察局|管理局)/)],
  government: [civicService('government', '政务服务', /(?:政务|行政)(?:服务|审批)(?:大厅|中心|局)/)],
  'social-security': [civicService('social-security', '社会保险', /(?:社保|社会保险|社会保障|人力资源和社会保障)(?:事务|管理|经办|服务|事业)?(?:局|中心|大厅)/)],
  legal: [civicService('legal', '公共法律服务', /公共法律服务(?:中心|大厅|工作站)|法律援助中心/),
    civicService('legal', '司法所', /司法所(?:\s*[（(][^）)]{1,16}[）)])?$/)],
  market: [civicService('market', '市场监督管理', /市场(?:监督管理|监管)(?:局|分局|所)/)],
  'medical-insurance': [civicService('medical-insurance', '医疗保障', /医疗保障(?:局|服务中心|事务中心|经办服务大厅)|医保(?:服务中心|办事大厅|经办大厅|服务大厅)/)],
  tax: [civicService('tax', '办税服务厅', /办税服务(?:厅|中心)|电子税务(?:服务厅|体验区)/)],
  'housing-fund': [civicService('housing-fund', '住房公积金', /住房公积金.*(?:中心|管理部|服务大厅|服务厅|分中心)/)],
  immigration: [civicService('immigration', '出入境接待大厅', /出入境.*(?:接待大厅|办证大厅|服务大厅|受理大厅|管理大队|管理支队)/)],
  petition: [civicService('petition', '信访', /信访(?:局|办公室|接待|服务)|(?:群众|来访|人民)(?:来访)?接待(?:中心|大厅)/)],
  location: []
}

// Only label the institution type when its published name identifies its role.
const institutionTagRules: Partial<Record<Kind, readonly (readonly [string, RegExp])[]>> = {
  "fire": [["消防救援站", /消防(?:救援)?(?:服务)?站/], ["消防救援机构", /消防救援(?:[支大中]队|局)/]],
  "police": [["派出所", /派出所/], ["公安机关", /公安(?:分局|局)/]],
  "traffic": [["交管机构", /交警|交通警察|交通管理|公安.{0,24}交通/]],
  "government": [["政务办理", /政务服务(?:大厅|中心)|行政服务(?:大厅|中心)/], ["行政审批", /行政审批(?:大厅|中心|局)/]],
  "social-security": [["社保经办", /社保(?:经办|服务|中心|大厅)|社会保险(?:事业|经办|管理|服务|中心)/], ["人社机构", /人力资源和社会保障/]],
  "legal": [["法律援助", /法律援助中心/], ["公共法律服务", /公共法律服务(?:中心|大厅|工作站)/], ["基层司法", /司法所/]],
  "market": [["市场监管", /市场(?:监督管理|监管)(?:局|分局|所)/]],
  "medical-insurance": [["医保经办", /医保(?:服务|办事|经办)|医疗保障(?:服务|经办|事务)/], ["医保机构", /医疗保障局/]],
  "tax": [["电子税务服务", /电子税务(?:服务厅|体验区)/], ["办税服务", /办税服务(?:厅|中心)/]],
  "housing-fund": [["住房公积金", /住房公积金/]],
  "immigration": [["出入境受理", /出入境.*(?:接待|办证|服务|受理)大厅/], ["出入境管理", /出入境.*管理(?:大队|支队)/]],
  "petition": [["信访接待", /来访.*接待|信访(?:接待|服务)/], ["信访机构", /信访(?:局|办公室)/]]
}

function institutionTags(kind: Kind, name: string): InstitutionTag[] {
  if (kind === 'emergency' && emergencyName.test(name)) return [{ label: '急诊急救', kind: 'type' }]
  const match = institutionTagRules[kind]?.find(([, pattern]) => pattern.test(name))
  return match ? [{ label: match[0], kind: 'type' }] : []
}

const isObject = (value: unknown): value is ObjectData =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const clean = (value: unknown, max = 160) => typeof value === 'string' ? value.trim().slice(0, max) : ''
const rows = (value: unknown): ObjectData[] => Array.isArray(value) ? value.filter(isObject) : []
function contact(value: unknown) {
  return clean(value).split(/[;；、,，/]/).map(s => s.replace(/[\s()（）-]/g, ''))
    .find(s => /^(0\d{9,11}|1[3-9]\d{9}|[48]00\d{7})$/.test(s)) || ''
}
function isPoint(p: unknown): p is Point & ObjectData {
  return isObject(p) && typeof p.longitude === 'number' && typeof p.latitude === 'number'
    && Number.isFinite(p.longitude) && Number.isFinite(p.latitude)
    && Math.abs(p.longitude) <= 180 && Math.abs(p.latitude) <= 90
}
function coordinates(value: unknown) {
  const parts = clean(value).split(',')
  if (parts.length !== 2 || !parts.every(s => /^-?\d+(?:\.\d+)?$/.test(s))) return
  const point = { longitude: Number(parts[0]), latitude: Number(parts[1]) }
  if (isPoint(point)) return point
}
function distance(value: unknown) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+(?:\.\d+)?$/.test(value))) return
  const result = Number(value)
  if (Number.isFinite(result) && result >= 0) return Math.round(result)
}
function address(parts: unknown[]) {
  let result = ''
  for (const part of parts.map(s => clean(s)).filter(Boolean)) {
    if (part.startsWith(result)) result = part
    else if (!result.includes(part)) result += part
  }
  return result
}
function originOf(row: ObjectData): Origin | undefined {
  const point = coordinates(row.location), id = clean(row.id, 80), name = clean(row.name, 96)
  const district = address([row.pname, row.cityname, row.adname])
  const detail = clean(row.address)
  const fullAddress = detail.includes(district) ? detail : address([district, detail])
  if (point && id && name && fullAddress) return { ...point, id, name, address: fullAddress }
}
function distanceFrom(origin: Point, place: Point) {
  const radians = Math.PI / 180
  const dLat = (place.latitude - origin.latitude) * radians
  const dLng = (place.longitude - origin.longitude) * radians
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(origin.latitude * radians) * Math.cos(place.latitude * radians) * Math.sin(dLng / 2) ** 2
  return earthRadiusM * 2 * Math.asin(Math.min(1, Math.sqrt(a)))
}

type Rectangle = readonly [Point, Point]
function outerSectors(point: Point, innerRadius: number, outerRadius: number): Rectangle[] {
  const { latitude, longitude } = point
  const radians = Math.PI / 180
  const bounds = (meters: number) => {
    const delta = meters / earthRadiusM
    const lng = Math.asin(Math.sin(delta) / Math.cos(latitude * radians)) / radians
    const lat = delta / radians
    return { n: latitude + lat, s: latitude - lat, w: longitude - lng, e: longitude + lng }
  }
  const outer = bounds(outerRadius + 10)
  if (!Number.isFinite(outer.w) || outer.w <= -180 || outer.e >= 180 || outer.n >= 90 || outer.s <= -90) return []
  // Skip only a conservatively inscribed square, so the entire annulus lies inside these four queries.
  const inner = bounds(innerRadius * 0.68)
  const rect = (w: number, n: number, e: number, s: number): Rectangle =>
    [{ longitude: w, latitude: n }, { longitude: e, latitude: s }]
  return [
    rect(outer.w, outer.n, outer.e, inner.n), rect(outer.w, inner.s, outer.e, outer.s),
    rect(outer.w, inner.n, inner.w, inner.s), rect(inner.e, inner.n, outer.e, inner.s)
  ]
}
function placeOf(poi: ObjectData, search: Search, lookupRadius: number, medicalSearch: boolean, queryPoint?: Point, onUnlisted?: (place: Origin, distanceM: number) => void): Place | undefined {
  if (!clean(poi.address)) return
  const origin = originOf(poi)
  const type = clean(poi.type)
  const distanceM = queryPoint && origin ? Math.round(distanceFrom(queryPoint, origin)) : distance(poi.distance)
  if (!origin || distanceM === undefined || distanceM > lookupRadius) return
  const name = origin.name
  const official = publicContactFor(search.kind, name, origin.address)
  if (!official && !search.name.test(name)) return
  const kind = search.kind === 'hospital' && emergencyName.test(name) ? 'emergency' : search.kind
  if (/停车场|出入口|入口|出口|宠物|犬|施工|建设中|筹建中|规划中|未启用|暂未开放|已关闭|旧址|宿舍|停车库|培训|用品|器材|便利店|食堂|家属院/.test(name)) return
  const medical = kind === 'hospital' || kind === 'emergency'
  if (medical) {
    // Wuhan health authority revoked this specific license on 2026-12-07; affiliates are not affected.
    // https://wjw.wuhan.gov.cn/gsgg/202612/t20261207_2890882.shtml
    if (/^武汉(?:市)?同济现代维创骨科医院(?:[（(]本部[)）])?$/.test(name) ||
      (name === '同济现代维创骨科医院' && origin.address.includes('武汉') && origin.address.includes('航空路'))) return
    const typecodes = clean(poi.typecode).split('|').filter(Boolean)
    if (typecodes.length ? !typecodes.some(code => /^(?:0901(?!02)\d{2}|0902(?!01)\d{2}|090400)$/.test(code))
      : !/医疗保健|医院|急救中心|急诊/.test(type)) return
    if (/体检|整形|美容|卫生院|诊所|门诊部|社区卫生|卫生服务站|住院部|收费处/.test(name)) return
    // An explicit hospital search can include relevant formal specialty hospitals, without labeling them emergency.
    if (!medicalSearch && /康复|口腔/.test(name)) return
  }
  if (!medical && !/政府机构|公检法|公安|党派团体|社会团体|事业单位/.test(type)) return
  if ((kind === 'police' || kind === 'fire' || kind === 'traffic') &&
      /警务室|工作站|志愿|微型|博物馆|宣传|设备|车管所|岗亭/.test(name)) return
  if ((kind === 'housing-fund' && /数据中心|机房/.test(name)) ||
      (kind === 'social-security' && /信访/.test(name))) return
  const campus = kind === 'hospital' ? officialCampus(name, origin.address) : undefined
  const phone = campus?.phone || official?.phone || contact(isObject(poi.business) ? poi.business.tel : undefined)
  if (!phone) {
    onUnlisted?.(origin, distanceM)
    return
  }
  const baseTags = kind === 'hospital' ? verifiedMedicalTags(name, origin.address) : undefined
  const verified = campus?.service.emergencyType === 'pediatric' ? [...(baseTags || []).filter(tag => tag.label !== '儿科'), verifiedPediatricEmergency] : (baseTags || [])
  const tags = kind === 'hospital' ? mergeMedicalTags(verified, medicalTypeTags(name, clean(poi.typecode), type)) : institutionTags(kind, official?.name || name)
  return { ...origin, ...(campus ? { id: campus.id, name: campus.name, address: campus.address, ...campus.service } : {}),
    ...(official ? { id: official.id, name: official.name, address: official.address, phonePurpose: official.purpose, phoneSourceUrl: official.sourceUrl, phonePublishedOn: official.publishedOn } : {}),
    kind, distanceM, phone, ...(tags.length ? { tags } : {}) }
}

type Landmark = { name: string; relation: 'inside' | 'nearby'; distanceM: number }
const recognizable = /商务住宅|政府机构|科教文化|交通设施|风景名胜|体育休闲|购物服务;商场|医疗保健/
const minor = /停车场|出入口|入口|出口|岗亭|快递|宠物|洗手间/
function originLabel(regeo: unknown): { address: string; area: string; landmark?: Landmark } {
  const data = isObject(regeo) ? regeo : {}
  const component = isObject(data.addressComponent) ? data.addressComponent : {}
  const street = isObject(component.streetNumber) ? component.streetNumber.street : undefined
  const area = address([clean(component.city) || component.province, component.district, clean(street) || component.township])
  const result = { address: clean(data.formatted_address) || area, area }
  const inside = rows(data.aois).flatMap(item => {
    const name = clean(item.name, 72), type = clean(item.type), area = Number(item.area)
    const containsPoint = item.distance === 0 || (typeof item.distance === 'string' && /^0(?:\.0+)?$/.test(item.distance))
    if (!name || minor.test(name) || !containsPoint || !Number.isFinite(area) || area <= 0 || area > 1_000_000) return []
    if (!recognizable.test(type) && !type.split('|').some(code => /^(?:06|08|09|11|12|13|14|15)\d{4}$/.test(code))) return []
    return [{ name, area }]
  }).sort((a, b) => a.area - b.area)[0]
  if (inside) return { ...result, landmark: { name: inside.name, relation: 'inside', distanceM: 0 } }
  const pois = rows(data.pois).flatMap(item => {
    const name = clean(item.name, 72), distanceM = distance(item.distance)
    return name && !minor.test(name) && recognizable.test(clean(item.type))
      && distanceM !== undefined && distanceM <= 200 ? [{ name, distanceM, relation: 'nearby' as const }] : []
  }).sort((a, b) => a.distanceM - b.distanceM)
  return { ...result, landmark: pois[0] }
}

async function readInput(request: Request): Promise<unknown> {
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  let body = '', bytes = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > 512) { void reader.cancel(); throw new RangeError('body') }
    body += decoder.decode(value, { stream: true })
  }
  return JSON.parse(body + decoder.decode())
}
function unique<T extends { id: string }>(items: T[], limit: number) {
  const seen = new Set<string>()
  return items.filter(item => !seen.has(item.id) && !!seen.add(item.id)).slice(0, limit)
}

function isRadius(value: unknown): value is Radius {
  return directoryRadii.some(radius => radius === value)
}
function directoryCursor(input: ObjectData): Cursor | undefined {
  const radiusM = input.radiusM ?? radius
  const afterDistanceM = input.afterDistanceM
  const afterPlaceId = input.afterPlaceId
  if (!isRadius(radiusM)) return
  if (afterDistanceM !== undefined && (typeof afterDistanceM !== 'number' || !Number.isInteger(afterDistanceM) ||
      afterDistanceM < 0 || afterDistanceM > radiusM)) return
  if (afterPlaceId !== undefined && (afterDistanceM === undefined || typeof afterPlaceId !== 'string' ||
      !afterPlaceId || afterPlaceId.length > 80 || clean(afterPlaceId) !== afterPlaceId)) return
  return { radiusM, afterDistanceM, afterPlaceId }
}
function compareId(a: string, b: string) { return a < b ? -1 : a > b ? 1 : 0 }
function comparePlaces(a: Place, b: Place) {
  return a.distanceM - b.distanceM || compareId(a.id, b.id)
}
function afterCursor(place: Pick<Place, 'id' | 'distanceM'>, cursor: Cursor) {
  return cursor.afterDistanceM === undefined || place.distanceM > cursor.afterDistanceM ||
    (place.distanceM === cursor.afterDistanceM && cursor.afterPlaceId !== undefined &&
      compareId(place.id, cursor.afterPlaceId) > 0)
}

type QuotaWindow = 'minute' | 'day'
type BudgetDecision = { allowed: true } | { allowed: false; window: QuotaWindow; retryAfter: number }
export function parseBudgetDecision(value: unknown): BudgetDecision {
  if (isObject(value)) {
    if (value.allowed === true) return { allowed: true }
    const window = value.window, seconds = value.retryAfter
    if (value.allowed === false && (window === 'minute' || window === 'day') && typeof seconds === 'number' &&
      Number.isInteger(seconds) && seconds >= 1 && seconds <= (window === 'day' ? 86400 : 60)) {
      return { allowed: false, window, retryAfter: seconds }
    }
  }
  throw new Error('Invalid quota response')
}

export function createNearbyHandler(options: {
  map: AmapWebService; staticMap?: (point: Point) => Promise<string>; allowedOrigins: readonly string[];
  requestsPerMinute?: number; clock?: () => number; claimBudget?: () => Promise<BudgetDecision>
}) {
  const { map } = options
  const clock = options.clock || Date.now
  let slot = -1, count = 0
  let blocked: { window: QuotaWindow; until: number } | undefined
  return async (request: Request) => {
    const origin = request.headers.get('origin')
    const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin',
      'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff' })
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers })
    if (origin && !options.allowedOrigins.includes(origin)) return json({ code: 'ORIGIN_DENIED' }, 403)
    if (origin) headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Expose-Headers', 'Retry-After')
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, apikey')
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (request.method !== 'POST') return json({ code: 'METHOD_NOT_ALLOWED' }, 405)
    if (!map.configured || !options.allowedOrigins.length) return json({ code: 'NOT_CONFIGURED' }, 503)
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || ''))
      return json({ code: 'INVALID_REQUEST' }, 415)
    let input: unknown
    try { input = await readInput(request) } catch (error) {
      return error instanceof RangeError ? json({ code: 'BODY_TOO_LARGE' }, 413) : json({ code: 'INVALID_REQUEST' }, 400)
    }
    if (!isObject(input)) return json({ code: 'INVALID_REQUEST' }, 400)
    const query = clean(input.query, 81), searchOrigin = input.action === 'search-origin'
    const mapPreview = input.action === 'map-preview'
    if (mapPreview ? !isPoint(input) : searchOrigin ? (query.length < 2 || query.length > 80 || (input.near !== undefined && !isPoint(input.near))) :
      (input.action !== undefined || !isPoint(input) || typeof input.category !== 'string' || !Object.hasOwn(namespaces, input.category)))
      return json({ code: 'INVALID_REQUEST' }, 400)
    const cursor = input.category !== 'location' && !searchOrigin && !mapPreview ? directoryCursor(input) : undefined
    if (!searchOrigin && !mapPreview && input.category !== 'location' && (!cursor || (input.query !== undefined && typeof input.query !== 'string') ||
      query.length > 80 || /[\x00-\x1f\x7f]/.test(query))) return json({ code: 'INVALID_REQUEST' }, 400)
    const limited = (window: QuotaWindow, retryAfter: number) => {
      headers.set('Retry-After', String(retryAfter))
      return json({ code: 'TRY_LATER', window, retryAfter }, 429)
    }
    const now = clock()
    if (options.claimBudget) {
      // The shared counter is authoritative (including day exhaustion). A local
      // minute limiter must not replace its daily reset time with 60 seconds.
      if (blocked && blocked.until > now) return limited(blocked.window, Math.ceil((blocked.until - now) / 1000))
      let claim: BudgetDecision
      try { claim = await options.claimBudget() } catch { return json({ code: 'NOT_CONFIGURED' }, 503) }
      if (claim.allowed === false) {
        const until = now + claim.retryAfter * 1000
        if (!blocked || until >= blocked.until) blocked = { window: claim.window, until }
        return limited(claim.window, claim.retryAfter)
      }
    } else {
      // The loopback dev server has no production credentials or shared DB.
      const minute = Math.floor(now / 60000)
      if (slot !== minute) { slot = minute; count = 0 }
      if (count >= (options.requestsPerMinute ?? 24)) return limited('minute', 60 - Math.floor(now / 1000) % 60)
      count++
    }
    if (mapPreview && isPoint(input)) {
      if (!options.staticMap) return json({ code: 'NOT_CONFIGURED' }, 503)
      try { return json({ image: await options.staticMap(input) }) }
      catch { return json({ code: 'MAP_UNAVAILABLE' }, 502) }
    }
    if (searchOrigin) {
      const params = { keywords: query, pageSize: 8 }
      const searches = isPoint(input.near) ? [map.nearby(input.near, { ...params, radiusM: 25000 })] : []
      searches.push(map.textSearch(params))
      const results = (await Promise.allSettled(searches)).filter(r => r.status === 'fulfilled')
      if (!results.length) return json({ code: 'MAP_UNAVAILABLE' }, 502)
      const candidates = results.flatMap(r => r.value.flatMap(item => originOf(item) || []))
      return json({ suggestions: unique(candidates, 8) })
    }
    if (!isPoint(input)) return json({ code: 'INVALID_REQUEST' }, 400)
    const point = input, category = input.category as Category
    const lookupRadius = cursor?.radiusM ?? radius
    const verifiedGradeOnly = category === 'medical' && gradeQuery.test(query)
    const firstPage = !cursor || cursor.afterDistanceM === undefined
    const regeoTask = firstPage
      ? map.reverseGeocode(point, { radiusM: 200, includeLandmarks: true }).catch(() => undefined)
      : Promise.resolve(undefined)
    const locationTask = regeoTask.then(originLabel)
    if (cursor && category === 'medical') {
      const search: Search = {
        kind: 'hospital', keyword: verifiedGradeOnly ? '医院' : (query || '医院'),
        types: verifiedGradeOnly ? hospitalTypes : emergencyTypes,
        name: verifiedGradeOnly ? hospitalName : new RegExp(hospitalName.source + '|' + emergencyName.source)
      }
      const matches: Place[] = []
      const missingContacts = new Map<string, number>()
      const callableIds = new Set<string>()
      const term = normalizedHospitalName(query)
      const recordMissingContact = (origin: Origin, distanceM: number) => {
        if (distanceM > lookupRadius || !afterCursor({ id: origin.id, distanceM }, cursor)) return
        // Count only a demonstrable match, not all of a provider's fuzzy suggestions.
        const tags = verifiedMedicalTags(origin.name, origin.address)
        const relevant = !query || query === '医院' || (verifiedGradeOnly
          ? tags?.some(tag => tag.kind === 'grade')
          : [origin.name, ...(tags || []).map(tag => tag.label)].some(value => normalizedHospitalName(value).includes(term)))
        if (relevant) missingContacts.set(origin.id, Math.min(missingContacts.get(origin.id) ?? Infinity, distanceM))
      }
      let succeeded = false, failed = false, searchLimited = false
      const timeout = AbortSignal.timeout(6500)
      const providerSearch = {
        keywords: search.keyword, types: search.types, includeBusiness: true, pageSize: providerPageSize, signal: timeout
      }
      const remember = (rows: ObjectData[], supplement = false) => {
        if (!supplement) succeeded = true
        for (const poi of rows) {
          const place = placeOf(poi, search, lookupRadius, Boolean(query), point, recordMissingContact)
          if (place) callableIds.add(place.id)
          if (place && afterCursor(place, cursor) &&
            (!verifiedGradeOnly || place.tags?.some(tag => tag.kind === 'grade'))) matches.push(place)
        }
      }
      // Fetch official campus POIs separately: AMap's general “医院” results can omit exact matches.
      const officialTask = (async () => {
        const selected = nearbyOfficialCampuses(point.longitude, point.latitude, query, verifiedGradeOnly)
        const signal = AbortSignal.timeout(3000)
        for (const [index, campus] of selected.entries()) {
          if (index) await new Promise(resolve => setTimeout(resolve, 230))
          if (signal.aborted) { searchLimited = true; break }
          try {
            const rows = await map.textSearch({ keywords: campus.keywords, pageSize: 8, signal })
            const found = rows.find(row => {
              const origin = originOf(row)
              return origin && officialCampus(origin.name, origin.address)?.id === campus.id
            })
            if (found) remember([found], true)
            else searchLimited = true
          } catch { searchLimited = true }
        }
      })()
      const directNameTask = firstPage && query.length >= 2 && !verifiedGradeOnly && !generalMedicalQuery.test(query)
        ? regeoTask.then(async regeo => {
          const component = regeo && isObject(regeo.addressComponent) ? regeo.addressComponent : {}
          const city = clean(component.city, 16)
          const keywords = query.includes('医院') || query.includes('保健院') ? query : query + '医院'
          // Bias short names to the city of the selected point, then try nationally when needed.
          const localName = /市$/.test(city) && !query.includes(city.slice(0, -1)) && !query.includes('市')
            ? city + keywords : ''
          const signal = AbortSignal.timeout(3500)
          for (const name of new Set([localName, keywords].filter(Boolean))) {
            if (signal.aborted) break
            const candidates = await map.textSearch({ keywords: name, types: hospitalTypes, includeBusiness: true,
              pageSize: 12, signal }).catch(() => [])
            const found = candidates.flatMap(row => {
              if (!normalizedHospitalName(clean(row.name)).includes(term)) return []
              const place = placeOf(row, { ...search, name: hospitalName }, Infinity, true, point, recordMissingContact)
              if (place && place.distanceM <= lookupRadius) callableIds.add(place.id)
              return place ? [place] : []
            }).sort(comparePlaces)
            if (found.length) return found
          }
          return []
        })
        : Promise.resolve<Place[]>([])
      const inner = directoryRadii[directoryRadii.indexOf(cursor.radiusM) - 1]
      // Never revert to the circular API for an outer ring; its radius is capped at 50 km.
      const useSectors = inner !== undefined && (cursor.radiusM > 50000 || (cursor.afterDistanceM ?? 0) >= inner)
      const sectors = useSectors ? outerSectors(point, inner, cursor.radiusM) : []
      if (useSectors && !sectors.length) searchLimited = true
      if (useSectors) {
        // Centered results can all be inside the previous circle, so query the outer area itself.
        for (const sector of sectors) {
          try {
            const page = await map.polygonPage(sector, providerSearch)
            remember(page.rows)
            if (page.received >= providerPageSize || page.received > page.rows.length) searchLimited = true
          } catch {
            failed = true
          }
          if (timeout.aborted) break
          if (sector !== sectors.at(-1)) await new Promise(resolve => setTimeout(resolve, 250))
        }
      } else {
        for (let page = 1; page <= medicalDepth; page++) {
          try {
            const result = await map.nearbyPage(point, {
              ...providerSearch, radiusM: lookupRadius, sortBy: 'distance', ...(page > 1 ? { page } : {})
            })
            const pois = result.rows
            remember(pois)
            if (result.received > pois.length) searchLimited = true
            const boundary = unique(matches.sort(comparePlaces), pageSize + 1).at(pageSize)
            const end = distance(pois.at(-1)?.distance)
            // The provider orders by its own distance; leave room for coordinate rounding differences.
            if (result.received < providerPageSize || (boundary && end !== undefined && end > boundary.distanceM + 35)) break
            if (page === medicalDepth) searchLimited = true
            else await new Promise(resolve => setTimeout(resolve, 260))
          } catch {
            failed = true
            break
          }
        }
      }
      const [named] = await Promise.all([directNameTask, officialTask])
      if (timeout.aborted || (useSectors && failed)) searchLimited = true
      matches.push(...named.filter(place => place.distanceM <= lookupRadius && afterCursor(place, cursor)))
      matches.sort(comparePlaces)
      const label = await locationTask
      // The same map POI can reappear in a named lookup with a number missing from its first result.
      let nearestWithoutPhoneM: number | undefined
      for (const [id, meters] of missingContacts) {
        if (!callableIds.has(id)) nearestWithoutPhoneM = Math.min(nearestWithoutPhoneM ?? Infinity, meters)
      }
      if (!succeeded && !matches.length && !named.length && !label.address && !label.landmark) return json({ code: 'MAP_UNAVAILABLE' }, 502)
      // A name lookup can find a different city. Keep that explicitly separate from nearby paging.
      if (!matches.length && named.length) return json({ ...label, places: unique(named, pageSize),
        partial: false, radiusM: lookupRadius, nameLookup: true, nearestWithoutPhoneM })
      const page = unique(matches, pageSize + 1)
      const places = page.slice(0, pageSize)
      const last = places.at(-1)
      const outerRadius = directoryRadii[directoryRadii.indexOf(cursor.radiusM) + 1]
      const nextCursor: Cursor | undefined = !succeeded ? undefined :
        (failed && !useSectors) || page.length > pageSize
          ? (last ? { radiusM: cursor.radiusM, afterDistanceM: last.distanceM, afterPlaceId: last.id } : cursor)
          : outerRadius ? { radiusM: outerRadius, afterDistanceM: cursor.radiusM } : undefined
      return json({ ...label, places, nearestWithoutPhoneM, partial: failed || (firstPage && !label.address && !label.landmark),
        radiusM: lookupRadius, ...(searchLimited ? { searchLimited: true } : {}), ...(!succeeded && !places.length ? { nearbyUnavailable: true } : {}),
        ...(nextCursor ? { nextRadiusM: nextCursor.radiusM, nextCursor } : {}) })
    }
    if (!cursor) {
      const label = await locationTask
      return json({ ...label, places: [], radiusM: lookupRadius, partial: !label.address && !label.landmark })
    }

    // Public offices share the distance cursor with hospitals.
    const candidates: Place[] = []
    let available = false, incomplete = false, capped = false
    const term = query.normalize('NFKC').replace(/\s/g, '')
    const time = AbortSignal.timeout(5800)
    let nearestWithoutPhoneM: number | undefined
    const textMatch = (place: Pick<Origin, 'name' | 'address'>) => !term || (place.name + place.address).normalize('NFKC').replace(/\s/g, '').includes(term)
    const publicOfficeTask = (async () => {
      const signal = AbortSignal.timeout(3200)
      for (const official of publicContactSeeds(category, point.longitude, point.latitude)) {
        if (signal.aborted) break
        const candidates = await map.textSearch({ keywords: official.mapName || official.name, pageSize: 8, signal }).catch(() => [])
        for (const row of candidates) {
          const poi = originOf(row)
          if (!poi || publicContactFor(category, poi.name, poi.address)?.id !== official.id) continue
          const search = namespaces[category].find(item => item.name.test(poi.name)) || (official.mapName ? namespaces[category][0] : undefined)
          if (!search) continue
          const place = placeOf(row, search, lookupRadius, false, point)
          if (place && afterCursor(place, cursor) && textMatch(place)) foundOfficial.push(place)
          break
        }
      }
    })
    const foundOfficial: Place[] = []
    const officialPending = publicOfficeTask()
    const previous = directoryRadii[directoryRadii.findIndex(r => r === cursor.radiusM) - 1]
    const outer = previous !== undefined && (cursor.afterDistanceM ?? 0) >= previous
    for (const search of namespaces[category]) {
      const args = { keywords: search.keyword, types: search.types, pageSize: providerPageSize, includeBusiness: true, signal: time }
      const keep = (data: { rows: ObjectData[]; received: number }) => {
        available = true
        if (data.rows.length < data.received) capped = true
        for (const row of data.rows) {
          const place = placeOf(row, search, lookupRadius, false, point, (origin, distanceM) => {
            if (distanceM >= (cursor.afterDistanceM ?? 0) && textMatch(origin))
              nearestWithoutPhoneM = Math.min(nearestWithoutPhoneM ?? Infinity, distanceM)
          })
          if (place && afterCursor(place, cursor) && textMatch(place)) candidates.push(place)
        }
      }
      if (outer) {
        const sectors = outerSectors(point, previous, cursor.radiusM)
        for (const sector of sectors) {
          try {
            const result = await map.polygonPage(sector, args)
            keep(result)
            if (result.received >= providerPageSize) capped = true
          } catch { incomplete = true }
          if (time.aborted) break
          if (sector !== sectors.at(-1)) await new Promise(resolve => setTimeout(resolve, 230))
        }
      } else {
        for (let page = 1; page <= 4; page++) {
          try {
            const result = await map.nearbyPage(point, { ...args, radiusM: lookupRadius, sortBy: 'distance', page })
            keep(result)
            const boundary = unique(candidates.filter(place => place.kind === search.kind).sort(comparePlaces), pageSize + 1).at(pageSize)
            const distanceEnd = distance(result.rows.at(-1)?.distance)
            if (result.received < providerPageSize || (namespaces[category].length === 1 && boundary && distanceEnd !== undefined && distanceEnd > boundary.distanceM + 35)) break
            if (page === 4) capped = true
            else await new Promise(resolve => setTimeout(resolve, 230))
          } catch { incomplete = true; break }
        }
      }
      if (time.aborted) { incomplete = true; break }
    }
    await officialPending
    candidates.push(...foundOfficial)
    const label = await locationTask
    if (!available && !candidates.length && !label.address && !label.landmark) return json({ code: 'MAP_UNAVAILABLE' }, 502)
    const page = unique(candidates.sort(comparePlaces), pageSize + 1), places = page.slice(0, pageSize)
    const last = places.at(-1), outerRadius = directoryRadii.find(r => r > cursor.radiusM)
    const nextCursor = !available ? undefined : last && page.length > pageSize
      ? { radiusM: cursor.radiusM, afterDistanceM: last.distanceM, afterPlaceId: last.id }
      : outerRadius ? { radiusM: outerRadius, afterDistanceM: cursor.radiusM } : undefined
    return json({ ...label, places, radiusM: lookupRadius, nextCursor, nearestWithoutPhoneM,
      partial: incomplete || (firstPage && !label.address && !label.landmark),
      ...(!available && !places.length ? { nearbyUnavailable: true } : {}), ...(capped || incomplete ? { searchLimited: true } : {}) })
  }
}
