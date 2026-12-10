export type MedicalTag = { label: string; kind: 'grade' | 'specialty' | 'feature' | 'type'; sourceUrl: string }

type Campus = {
  names: readonly string[]
  district: string | RegExp
  suffixes?: readonly string[]
  street: string
  tags: MedicalTag[]
}
const pediatricDirectory = 'https://wjw.wuhan.gov.cn/gsgg/202611/t20261106_2875841.shtml'

// Official records only. A label is never carried to an unnamed or different campus.
const campuses: readonly Campus[] = [
  {
    names: ['华中科技大学同济医学院附属同济医院', '武汉同济医院', '同济医院'],
    district: '硚口区', suffixes: ['本部', '主院区', '汉口院区'], street: '解放大道1095号', // 2026-08-14 registration: 主院区.
    tags: [
      { label: '三甲', kind: 'grade', sourceUrl: 'https://wjw.hubei.gov.cn/zfxxgk/zc/gkwj/ywh/202604/t20260414_5914204.shtml' },
      { label: '儿科', kind: 'specialty', sourceUrl: pediatricDirectory }
    ]
  },
  {
    names: ['华中科技大学同济医学院附属协和医院', '武汉协和医院', '协和医院'],
    district: '江汉区', suffixes: ['本部', '主院区'], street: '解放大道1277号', // Hospital's location guide identifies this as 主院区.
    tags: [
      { label: '三甲', kind: 'grade', sourceUrl: 'https://wjw.hubei.gov.cn/zfxxgk/zc/gkwj/ywh/202403/t20240313_5118667.shtml' },
      { label: '心血管内科', kind: 'feature', sourceUrl: 'https://www.whuh.com/ppxk/tszk/xxgnk.htm' }
    ]
  },
  {
    names: ['华中科技大学同济医学院附属协和医院车谷院区', '武汉协和医院车谷院区', '协和医院车谷院区',
      '华中科技大学同济医学院附属协和医院西院', '武汉协和医院西院', '协和医院西院'],
    district: /蔡甸区|经开区|经济技术开发区/, street: '神龙大道58号',
    tags: [
      { label: '神经内科', kind: 'feature', sourceUrl: 'https://xiyuan.whuh.com/ksdh/tszk/sjnk.htm' },
      { label: '儿科', kind: 'specialty', sourceUrl: pediatricDirectory }
    ]
  },
  {
    names: ['武汉亚心总医院', '亚心总医院'],
    district: /汉阳区|蔡甸区|经开区|经济技术开发区/, street: '太子湖北路300号',
    tags: [
      { label: '三甲', kind: 'grade', sourceUrl: 'https://wjw.hubei.gov.cn/zfxxgk/zc/gkwj/ywh/202604/t20260414_5914204.shtml' },
      { label: '儿科', kind: 'specialty', sourceUrl: pediatricDirectory }
    ]
  },
  {
    names: ['武汉儿童医院', '武汉市儿童医院', '武汉儿童医院武汉市妇幼保健院'],
    district: '江岸区', street: '香港路100号',
    tags: [
      { label: '三甲', kind: 'grade', sourceUrl: 'https://www.wuhan.gov.cn/ztzl/yjs/2025/drz/whswsjkwyh_36985/sndjs_36987/202510/P020251011575060279173.pdf#page=4' },
      { label: '儿童专科', kind: 'specialty', sourceUrl: 'https://www.zgwhfe.com/zwz/zb/zbgg/content_1232' }
    ]
  }
]
const compact = (value: string) => value.normalize('NFKC').replace(/[\s()—-]/g, '')

export function verifiedMedicalTags(name: string, address: string): readonly MedicalTag[] | undefined {
  const title = compact(name)
  const where = compact(address)
  // Hospital recruitment identifies the main site at 32 Renmin South Road; the NCMI directory confirms its grade.
  if (where.includes('十堰市') && where.includes('茅箭区') && /人民南路(?:30|32)号/.test(where) &&
      /^(?:十堰市?)?太和医院(?:总院|本部|主院区)?$/.test(title)) {
    return [{ label: '三甲', kind: 'grade', sourceUrl: 'https://csp.ncmi.cn/UsersInfo/UserUnit/UserUnitDetailWeb?uid=00215' }]
  }
  // Known abbreviations are allowed only when the city, district and exact published street number match.
  if (!/(?:武汉市|武汉经开区|武汉经济技术开发区)/.test(where)) return
  return campuses.find(campus => (typeof campus.district === 'string' ? where.includes(campus.district) : campus.district.test(where)) && where.includes(campus.street) &&
    campus.names.some(name => ['', ...(campus.suffixes ?? [])]
      .some(suffix => title === name + suffix)))?.tags
}

const mapTagSource = 'https://lbs.amap.com/api/webservice/guide/api-advanced/newpoisearch'

/** Conservative facility descriptions; never infer a level or emergency capability from a name. */
export function medicalTypeTags(name: string, typecodes: string, providerType: string): MedicalTag[] {
  const title = compact(name)
  const byName = /中西医结合医院/.test(title) ? '中西医结合' : /(?:中医医院|中医院)/.test(title) ? '中医医院' : ''
  const codes = typecodes.split('|')
  const types = providerType.split(/[;|]/).map(value => value.trim())
  const general = codes.includes('090100') || codes.includes('090101') || types.includes('综合医院')
  const special = codes.some(code => /^0902(?!01)\d{2}$/.test(code)) || types.includes('专科医院')
  const label = byName || (special && !general ? '专科医院' : general && !special ? '综合医院' : '')
  const tags: MedicalTag[] = label ? [{ label, kind: 'type', sourceUrl: mapTagSource }] : []
  if (/分院$/.test(title)) tags.push({ label: '分院', kind: 'type', sourceUrl: mapTagSource })
  return tags
}

export function mergeMedicalTags(verified: readonly MedicalTag[], basic: readonly MedicalTag[]): MedicalTag[] {
  const seen = new Set<string>()
  // Prefer official grades and services over broad map categories; avoid redundant specialty chips.
  const includeBasic = basic.filter(tag => tag.label !== '专科医院' || !verified.some(item => item.label.endsWith('专科')))
  return [...verified, ...includeBasic].filter(tag => !seen.has(tag.label) && !!seen.add(tag.label)).slice(0, 3)
}
