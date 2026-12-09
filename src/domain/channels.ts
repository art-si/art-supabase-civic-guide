export type Channel = {
  id: string
  group: 'emergency' | 'service' | 'complaint' | 'petition'
  name: string
  summary: string
  scope: string
  keywords: readonly string[]
  phone?: string
  url?: string
  sourceName: string
  sourceUrl: string
  verifiedOn: string
}

const verifiedOn = '2026-12-09'
const emergencySource = {
  group: 'emergency' as const,
  scope: '中国大陆常用号码，接警安排以当地为准',
  sourceName: '国家应急广播 · 应急指南',
  sourceUrl: 'https://www.cneb.gov.cn/yjzn/',
  verifiedOn
}
const marketSource = {
  group: 'complaint' as const,
  phone: '12315',
  url: 'https://www.12315.cn/',
  scope: '中国大陆市场监管领域，按属地和主管部门办理',
  sourceName: '国家市场监督管理总局 · 投诉举报指南',
  sourceUrl: 'https://www.samr.gov.cn/hd/index.html',
  verifiedOn
}

/** Only editorial directory entries backed by an official source. Do not store submissions. */
export const channels: readonly Channel[] = [
  { ...emergencySource, id: 'medical-120', name: '医疗急救', phone: '120',
    summary: '急病、严重受伤等需要紧急医疗救援时。', keywords: ['救护车', '伤病', '急症'] },
  { ...emergencySource, id: 'fire-119', name: '火灾报警', phone: '119',
    summary: '发生火灾、发现火情时。', keywords: ['消防', '着火', '失火'] },
  { ...emergencySource, id: 'police-110', name: '公安报警', phone: '110',
    summary: '遇到违法犯罪、治安警情或有紧迫危险需要警方协助时。', keywords: ['警察', '治安', '求救', '正在遭遇诈骗'] },
  { ...emergencySource, id: 'traffic-122', name: '交通事故报警', phone: '122',
    summary: '发生道路交通事故需要报警时。', keywords: ['交警', '车祸', '道路事故'] },
  { id: 'government-12345', group: 'service', name: '政务服务便民热线', phone: '12345',
    summary: '咨询政府管理或公共服务，反映非紧急民生问题。遇紧急情况请用相应应急专线。',
    scope: '按属地受理，线上入口和具体范围以当地公布为准', keywords: ['政务', '民生', '物业', '噪声', '建议', '市民热线'],
    sourceName: '国务院办公厅文件 · 中国首都之窗',
    sourceUrl: 'https://www.beijing.gov.cn/zhengce/gwywj/202205/t20220516_2711529.html', verifiedOn },
  { id: 'social-security-12333', group: 'service', name: '人社政策咨询', phone: '12333',
    summary: '咨询就业、社会保险等人力资源和社会保障政策。',
    scope: '全国统一咨询号码，具体服务以当地人社部门为准', keywords: ['就业', '社保', '养老', '劳动', '人社'],
    sourceName: '人社部 · 中国人力资源市场网',
    sourceUrl: 'https://chrm.mohrss.gov.cn/%E5%85%AC%E4%BC%97%E7%95%99%E8%A8%80/', verifiedOn },
  { id: 'legal-12348', group: 'service', name: '公共法律服务', phone: '12348',
    url: 'https://12348.moj.gov.cn/',
    summary: '咨询法律问题，了解法律援助等公共法律服务的正规入口。',
    scope: '热线按属地提供服务；网站为司法部中国法律服务网', keywords: ['律师', '法律援助', '法律咨询', '劳动争议'],
    sourceName: '国务院办公厅 · 全国公共法律服务电话', sourceUrl: 'https://jsz.mof.gov.cn/zhengcefagui/202111/t20211130_3770322.htm', verifiedOn },
  { ...marketSource, id: 'consumer-complaint', name: '消费投诉',
    summary: '购买商品或接受服务发生消费争议，希望解决自己的权益问题。',
    keywords: ['买东西', '退款', '退货', '网购', '售后', '维权', '消费者'] },
  { ...marketSource, id: 'market-report', name: '市场监管举报',
    summary: '发现疑似违反市场监管规定的行为，向监管部门反映线索。',
    keywords: ['假冒', '价格欺诈', '虚假宣传', '食品安全', '商家'] },
  { id: 'online-information', group: 'complaint', name: '网络违法和不良信息举报',
    url: 'https://www.12377.cn/',
    summary: '反映互联网违法和不良信息。是否受理由官方按举报类型判断。',
    scope: '中央网信办举报中心入口，不是紧急报警或追讨损失渠道', keywords: ['12377', '网络谣言', '网络侵权', '不良信息', '网信'],
    sourceName: '中央网信办举报中心 · 举报指南', sourceUrl: 'https://www.12377.cn/h5/jbzn.html', verifiedOn },
  { id: 'discipline-12388', group: 'complaint', name: '纪检监察举报', phone: '12388',
    url: 'https://www.12388.gov.cn/',
    summary: '按纪检监察受理范围反映违纪或涉嫌职务违法、职务犯罪的线索。',
    scope: '按举报对象和管辖范围选官方入口，不受理普通消费纠纷', keywords: ['纪委', '监察', '腐败', '检举', '职务违法'],
    sourceName: '中央纪委国家监委 · 检举举报渠道说明',
    sourceUrl: 'https://www.ccdi.gov.cn/yaowenn/202402/t20240227_330614_m.html', verifiedOn },
  { id: 'petition-online', group: 'petition', name: '网上信访',
    url: 'https://wsxf.gjxfj.gov.cn/page/',
    summary: '查看国家信访局及各地网上信访入口。适用范围、材料要求以官方页面为准。',
    scope: '国家信访局官方导航，不代提交，不替代依法应走的其他程序', keywords: ['信访', '上访', '来访', '诉求', '网上投诉受理'],
    sourceName: '国家信访局 · 网上投诉受理办公室', sourceUrl: 'https://wsxf.gjxfj.gov.cn/page/', verifiedOn }
]
