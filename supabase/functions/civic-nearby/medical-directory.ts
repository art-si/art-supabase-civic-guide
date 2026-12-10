import type { MedicalTag } from './medical-labels.ts'

export const pediatricEmergencySource = 'https://wjw.wuhan.gov.cn/gsgg/202611/t20261106_2875841.shtml'
export type EmergencyType = 'adult' | 'pediatric' | 'general'
const pediatricService = {
  emergencyType: 'pediatric', phonePurpose: '儿科服务联系电话（非急救调度）',
  phoneSourceUrl: pediatricEmergencySource, phonePublishedOn: '2026-12-10'
} as const

type Campus = {
  id: string; name: string; aliases?: readonly string[]; keywords: string; street: string; address: string; phone: string
  service: { emergencyType?: EmergencyType; phonePurpose: string; phoneSourceUrl: string; phonePublishedOn?: string }
}
// The notice displays 2026-12-10 as its publication date (not the date in its URL).
// Rows 4, 271 and 291 list pediatric emergency care, but the number column says only 联系方式.
// This reviewed subset is not a complete municipal register.
const campuses: readonly Campus[] = [
  { id: 'wuhan-children-west', name: '武汉儿童医院（西院区）', keywords: '武汉儿童医院西院区', service: pediatricService,
    aliases: ['武汉市儿童医院西院区'], street: '太子湖北路55号', address: '湖北省武汉市经济技术开发区太子湖北路55号', phone: '02784395001' },
  { id: 'wuhan-children-main', name: '武汉儿童医院', keywords: '武汉儿童医院 香港路100号', service: pediatricService,
    aliases: ['武汉市儿童医院', '武汉儿童医院武汉市妇幼保健院', '武汉儿童医院本部', '武汉儿童医院主院区'],
    street: '香港路100号', address: '湖北省武汉市江岸区香港路100号', phone: '02782433350' },
  { id: 'wuhan-tongji-optics-valley', name: '华中科技大学同济医学院附属同济医院（光谷院区）',
    keywords: '武汉同济医院光谷院区', aliases: ['武汉同济医院光谷院区','同济医院光谷院区'], service: pediatricService,
    street: '高新大道501号', address: '湖北省武汉市洪山区高新大道501号', phone: '02763639960' }
]

const compact = (s: string) => s.normalize('NFKC').replace(/[\s()·—-]/g, '')
export function officialCampus(name: string, address: string) {
  const title = compact(name), where = compact(address)
  if (!where.includes('武汉市')) return undefined
  return campuses.find(campus => where.includes(campus.street) &&
    [campus.name, ...(campus.aliases || [])].some(alias => compact(alias) === title))
}

export function nearbyOfficialCampuses(longitude: number, latitude: number, query: string, gradesOnly: boolean) {
  // Loose Wuhan-region gate only limits provider calls; exact inclusion uses the map point and distance.
  if (longitude < 113.55 || longitude > 115.25 || latitude < 29.85 || latitude > 31.50) return []
  const term = compact(query)
  return campuses.filter(c => gradesOnly || !term ||
    [c.name, ...(c.aliases || []), c.street, '医院', '儿科', '小儿科', '儿科急诊', '儿童急诊', '小儿急诊', '急诊']
      .some(value => compact(value).includes(term)))
}

export const verifiedPediatricEmergency: MedicalTag = {
  label: '儿科急诊', kind: 'specialty', sourceUrl: pediatricEmergencySource
}
