type PublicContact = { id: string; category: string; name: string; aliases: readonly string[]; street: string; streetVariant?: RegExp;
  address: string; phone: string; purpose: string; sourceUrl: string; publishedOn?: string; district?: string; mapName?: string; region: readonly [number, number, number, number] }

const fangxianWindowSource = 'https://news.hubeidaily.net/mobile/c_2245062.html'
const fangxianTalentSource = 'https://chrm.mohrss.gov.cn/流动人员人事档案管理服务机构信息/湖北省流动人员人事档案管理服务机构一览表/'
const fangxianHall = {
  mapName: '房县政务服务中心',
  district: '十堰市房县',
  street: '诗经大道1号',
  streetVariant: /诗经文化广场后市民之家A栋1层/,
  address: '湖北省十堰市房县城关镇诗经大道1号市民之家A栋1楼',
  aliases: [],
  region: [109.45, 112.1, 30.9, 33.2] as const
}
// County government public service windows, published by the county's reporter on Hubei Daily on 2024-11-06.
const fangxianCountyWindows: readonly PublicContact[] = [
  { ...fangxianHall, id: 'fangxian-tax-window', category: 'tax', name: '房县政务服务中心 · 税务窗口',
    phone: '07193247339', purpose: '税费申报、开票', sourceUrl: fangxianWindowSource, publishedOn: '2024-11-06' },
  { ...fangxianHall, id: 'fangxian-fund-window', category: 'housing-fund', name: '房县政务服务中心 · 公积金窗口',
    phone: '07193245066', purpose: '公积金贷款、提取', sourceUrl: fangxianWindowSource, publishedOn: '2024-11-06' },
  { ...fangxianHall, id: 'fangxian-resident-insurance-window', category: 'medical-insurance', name: '房县政务服务中心 · 居民医保参保窗口',
    phone: '07193246121', purpose: '居民医保参保', sourceUrl: fangxianWindowSource, publishedOn: '2024-11-06' },
  { ...fangxianHall, id: 'fangxian-talent-records-window', category: 'social-security', name: '房县政务服务中心 · 人事档案窗口',
    address: fangxianHall.address + '（F5、F6号窗口）', phone: '07193222959',
    purpose: '流动人员人事档案', sourceUrl: fangxianTalentSource }
]

// Numbers here come from public government directories, not the map provider. Preserve the published purpose.
const contacts: readonly PublicContact[] = [
  { id: 'wuhan-hanyang-fire-brigade', category: 'fire', name: '武汉市汉阳区消防救援大队',
    aliases: ['汉阳区消防救援大队','武汉市汉阳区消防救援大队武汉市汉阳区消防救援局'],
    street: '百灵路特3号', streetVariant: /百灵路3号/, address: '湖北省武汉市汉阳区琴断口街百灵路特3号', phone: '02784842686',
    purpose: '举报投诉 · 非报警', sourceUrl: 'https://www.hanyang.gov.cn/tszt/yfxz/xzzfgs/sqgs/202512/t20251215_2695123.shtml',
    region: [113.0, 115.7, 29.3, 31.7] },
  { id: 'wuhan-hanyang-police-bureau', category: 'police', name: '武汉市公安局汉阳区分局',
    aliases: ['武汉市公安局汉阳分局','市公安局汉阳分局','汉阳区公安分局','武汉市公安局汉阳区分局机关'],
    street: '鹦鹉大道456号', streetVariant: /鹦鹉大道456(?:号|$|建港地铁站)/, address: '湖北省武汉市汉阳区鹦鹉大道456号', phone: '02784841708',
    purpose: '政策咨询 · 非报警', sourceUrl: 'https://www.hanyang.gov.cn/bmxxgk/ssfzjg/hygafj/fdzdgknr/jgjj/',
    region: [113.0, 115.7, 29.3, 31.7] },
  { id: 'wuhan-hanyang-government-center', category: 'government', name: '武汉市汉阳区政务服务中心',
    aliases: ['汉阳区行政审批服务中心','武汉市汉阳区行政审批服务中心','汉阳区政务服务中心','武汉市汉阳区行政审批服务局'],
    street: '四新北路125号', address: '湖北省武汉市汉阳区四新北路125号', phone: '02784670589',
    purpose: '政务办公电话', sourceUrl: 'https://www.hanyang.gov.cn/bmxxgk/zfgzjg/qxzspj/fdzdgknr/jgjj24/jgzn/',
    region: [113.0, 115.7, 29.3, 31.7] },
  { id: 'wuhan-hanyang-traffic-brigade', category: 'traffic', name: '武汉市公安局汉阳区交通大队',
    aliases: ['武汉市公安局交通管理局汉阳大队','汉阳区交通大队','武汉市公安局交通管理局汉阳区交通大队'],
    street: '鹦鹉大道277号', address: '湖北省武汉市汉阳区鹦鹉大道277号', phone: '02784516656',
    purpose: '政策咨询 · 非事故报警', sourceUrl: 'https://www.hanyang.gov.cn/bmxxgk/ssfzjg/hyjtdd/fdzdgknr/jgjj/',
    region: [113.0, 115.7, 29.3, 31.7] },
  { id: 'wuhan-economic-development-government-center', category: 'government', name: '武汉经开区政务服务中心',
    aliases: ['武汉经济技术开发区政务服务中心','武汉经济技术开发区汉南区政务服务中心','武汉经开区汉南区政务服务中心'],
    street: '东风大道88号', address: '湖北省武汉市经济技术开发区东风大道88号', phone: '02763566636',
    purpose: '政府信息公开查阅场所电话', sourceUrl: 'https://www.whkfq.gov.cn/xxgk/dfhbmptlj/gwhqzfjg/xzspjpt/xxgkzn/202111/t20211117_1843206.html',
    region: [113.0, 115.7, 29.3, 31.7] },
  ...fangxianCountyWindows
]

const compact = (s: string) => s.normalize('NFKC').replace(/[\s()·—-]/g, '')
export function publicContactFor(category: string, name: string, address: string) {
  const title = compact(name), where = compact(address)
  return contacts.find(row => row.category === category && where.includes(row.district || '武汉市') && (where.includes(row.street) || row.streetVariant?.test(where)) &&
    [row.mapName || row.name, ...row.aliases].some(alias => compact(alias) === title))
}

export function publicContactSeeds(category: string, longitude: number, latitude: number) {
  return contacts.filter(row => {
    const [west, east, south, north] = row.region
    return row.category === category && longitude >= west && longitude <= east && latitude >= south && latitude <= north
  })
}
