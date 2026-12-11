type OnlineContact = {
  kind: string
  name: string
  instruction: string
}

export type Channel = {
  id: string
  group: 'emergency' | 'service' | 'complaint' | 'report' | 'petition'
  name: string
  summary: string
  scope: string
  contactNotes?: string
  keywords: readonly string[]
  /** Short, editorial examples of things a user may actually say. Not contact data. */
  taskPhrases?: readonly string[]
  phone?: string
  url?: string
  onlineContacts?: readonly OnlineContact[]
  sourceName: string
  sourceUrl: string
  verifiedOn: string
}

const verifiedOn = '2026-12-09'
const expansionVerifiedOn = '2026-12-10'
const hotlineDirectory = 'https://jsz.mof.gov.cn/zhengcefagui/202111/t20211130_3770322.htm'
const emergencySource = {
  group: 'emergency' as const,
  scope: '中国大陆常用号码，接警安排以当地为准',
  sourceName: '国家应急广播 · 应急指南',
  sourceUrl: 'https://www.cneb.gov.cn/yjzn/',
  verifiedOn
}
const marketSource = {
  phone: '12315',
  url: 'https://www.12315.cn/',
  onlineContacts: [
    { kind: '微信小程序', name: '全国12315平台', instruction: '微信搜 12315，选择「全国12315平台」小程序。' },
    { kind: '支付宝小程序', name: '12315', instruction: '支付宝搜 12315，认准全国12315平台。' }
  ],
  scope: '中国大陆市场监管领域，按属地和主管部门办理',
  sourceName: '国家市场监督管理总局 · 全国12315平台',
  sourceUrl: 'https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/zfjcs/art/2025/art_aef4c15129314c039a568187a60b243d.html',
  verifiedOn: expansionVerifiedOn
}

/** Only editorial directory entries backed by an official source. Do not store submissions. */
export const channels: readonly Channel[] = [
  { ...emergencySource, id: 'medical-120', sourceName: '国家卫生健康委 · 健康素养释义',
    sourceUrl: 'https://www.nhc.gov.cn/xcs/c100122/202405/f251e896a50a49ff8c632b4b3da93126/files/1734001844015_12363.pdf#page=50',
    contactNotes: '说清患者所在的详细地址、主要症状或伤情，留下呼救者的姓名和联系电话。', name: '医疗急救', phone: '120',
    summary: '急病、严重受伤等需要紧急医疗救援时。', keywords: ['救护车', '伤病', '急症', '急诊', '急救中心', '医院', '附近医院', '最近的医院'] },
  { ...emergencySource, id: 'fire-119', sourceName: '江苏省消防救援总队 · 消防科普',
    sourceUrl: 'https://js.119.gov.cn/202608/fcad183dfc5444a7b16647be70f37090_c_ae44ea8571514068b93a.html',
    contactNotes: '说清起火的详细地址、楼层和部位、火势，以及是否有人被困。留下能接听的回拨电话。', name: '火灾报警', phone: '119',
    summary: '发生火灾、发现火情时。', keywords: ['消防', '消防站', '着火', '失火', '起火', '火警'] },
  { ...emergencySource, id: 'police-110', sourceName: '广州市公安局 · 报警接警流程',
    sourceUrl: 'https://gaj.gz.gov.cn/xxgk/zfxxgkml/zfxxgkml/qt/content/post_3983748.html',
    contactNotes: '简要说明什么时候、在哪里发生了什么事，并留下联络方式，配合接警员提问。', name: '公安报警', phone: '110',
    summary: '遇到违法犯罪、治安警情或有紧迫危险需要警方协助时。', keywords: ['警察', '派出所', '警务室', '治安', '求救', '正在遭遇诈骗'] },
  { ...emergencySource, id: 'traffic-122', sourceName: '北京经开区 · 公共应急指南',
    sourceUrl: 'https://kfqgw.beijing.gov.cn/zwgkkfq/zdlyxxgk/zfcg/202207/P020220719380458438075.pdf#page=39',
    contactNotes: '说明事故发生的时间、地点和主要情况，并告知事故造成的后果。', name: '交通事故报警', phone: '122',
    summary: '发生道路交通事故需要报警时。', keywords: ['交警', '车祸', '道路事故'] },
  { id: 'government-12345', group: 'service', name: '政务服务便民热线', phone: '12345',
    summary: '咨询政府管理或公共服务，反映非紧急民生问题。遇紧急情况请用相应应急专线。',
    scope: '按属地受理，线上入口和具体范围以当地公布为准', keywords: ['政务', '民生', '物业', '噪声扰民', '噪音扰民', '建议', '市民热线'],
    sourceName: '国务院办公厅文件 · 中国首都之窗',
    sourceUrl: 'https://www.beijing.gov.cn/zhengce/gwywj/202205/t20220516_2711529.html', verifiedOn },
  { id: 'social-security-12333', group: 'service', name: '人社政策咨询', phone: '12333',
    summary: '咨询就业、社会保险等人力资源和社会保障政策。',
    scope: '全国统一咨询号码，具体服务以当地人社部门为准',
    contactNotes: '遇到欠薪，可先向人社热线咨询用工地劳动保障监察机构的联系方式；拨打咨询电话不等于已提交投诉。',
    taskPhrases: ['公司拖欠工资', '老板不发工资', '工资一直没发'],
    keywords: ['就业', '社保', '社保转移', '养老', '劳动', '人社', '欠薪', '拖欠工资', '工资拖欠', '不发工资', '讨薪'],
    sourceName: '人社部 · 中国人力资源市场网',
    sourceUrl: 'https://chrm.mohrss.gov.cn/%E5%85%AC%E4%BC%97%E7%95%99%E8%A8%80/', verifiedOn },
  { id: 'legal-12348', group: 'service', name: '公共法律服务', phone: '12348',
    url: 'https://12348.moj.gov.cn/',
    summary: '咨询法律问题，了解法律援助等公共法律服务的正规入口。',
    scope: '热线按属地提供服务；网站为司法部中国法律服务网', keywords: ['律师', '法律援助', '法律咨询', '劳动争议'],
    sourceName: '国务院办公厅 · 全国公共法律服务电话', sourceUrl: 'https://jsz.mof.gov.cn/zhengcefagui/202111/t20211130_3770322.htm', verifiedOn },
  { id: 'medical-insurance', group: 'service', name: '医保经办', phone: '12393',
    url: 'https://fuwu.nhsa.gov.cn/',
    summary: '查参保信息、跨省异地就医备案和定点机构，咨询医保报销。',
    scope: '按参保地政策办理。部分地区热线已并入当地 12345；急救请拨 120。',
    contactNotes: '先分清参保地与就医地。查询自己的记录时，请在国家医保服务平台内登录。',
    keywords: ['医疗保险', '医保卡', '医保报销', '异地就医', '备案', '定点药店', '经办大厅'],
    sourceName: '国务院办公厅 · 医疗保障服务热线', sourceUrl: hotlineDirectory, verifiedOn: expansionVerifiedOn },
  { id: 'tax-service', group: 'service', name: '办税缴费', phone: '12366',
    url: 'https://12366.chinatax.gov.cn/index.html',
    summary: '问个税申报、发票和缴费，查办税指南或办税服务厅。',
    scope: '面向纳税人和缴费人，具体窗口和办理条件以主管税务机关为准。',
    contactNotes: '先选办税地区。需要查发票时可使用官方平台的发票查验入口。',
    keywords: ['税务局', '个人所得税', '退税', '办税服务厅', '电子税务局', '发票查验', '税费'],
    sourceName: '国家税务总局 · 税费服务平台', sourceUrl: 'https://12366.chinatax.gov.cn/index.html', verifiedOn: expansionVerifiedOn },
  { id: 'housing-fund', group: 'service', name: '住房公积金', phone: '12329',
    url: 'https://gjzwfw.www.gov.cn/col/col1450/index.html',
    summary: '查公积金余额，咨询缴存、提取、贷款及异地转移。',
    scope: '按缴存地办理。部分地区由 12345 接听，以当地公积金中心公告为准。',
    contactNotes: '查询余额用官方入口。办理提取或贷款前，先确认缴存地的材料和受理网点。',
    keywords: ['住房', '公积金中心', '租房提取', '房贷', '购房', '缴存明细', '余额'],
    sourceName: '国务院办公厅 · 住房公积金热线', sourceUrl: hotlineDirectory, verifiedOn: expansionVerifiedOn },
  { id: 'immigration-service', group: 'service', name: '出入境办证', phone: '12367',
    url: 'https://s.nia.gov.cn/',
    summary: '查护照、往来港澳通行证等证件的办理指南和出入境接待窗口。',
    scope: '国家移民管理机构受理出入境管理咨询；不代办外国驻华使领馆签证。',
    contactNotes: '先选证件类型和办理地，再看是否需要预约。人在海外遇险，请联系当地应急部门和领保热线。',
    keywords: ['护照', '港澳通行证', '签注', '出入境大厅', '移民局', '换发证件'],
    sourceName: '国家移民管理局 · 12367 服务平台', sourceUrl: 'https://www.nia.gov.cn/n1439376/c1439348/content.html', verifiedOn: expansionVerifiedOn },
  { id: 'railway-service', group: 'service', name: '铁路出行', phone: '12306',
    url: 'https://www.12306.cn/index/',
    summary: '查火车票、改签退票规则，登记列车或车站遗失的物品。',
    scope: '中国铁路旅客服务，不受理航空、长途汽车和城市地铁票务。',
    contactNotes: '找遗失物品时准备乘车日期、车次、车站或座位，以及物品特征。',
    taskPhrases: ['火车票申请退款', '火车票退款', '火车票退费', '火车票怎么退', '高铁票怎么退', '东西落在火车上'],
    keywords: ['高铁', '火车', '退票', '车票', '铁路客服', '失物招领', '改签'],
    sourceName: '中国铁路 12306 · 客服电话', sourceUrl: 'https://www.12306.cn/index/view/infos/service_number.html', verifiedOn: expansionVerifiedOn },
  { id: 'disability-service', group: 'service', name: '残疾人证服务',
    url: 'https://www.cdpf.org.cn/fwpt1/cjrz2/',
    summary: '查看残疾人证新办、换领和补办指南，了解跨省通办方式。',
    scope: '中国残联办证指南；线下由相应县级残联或当地政务服务窗口受理。',
    contactNotes: '先选新办、换领或补办，再核对材料；异地办理可查询“跨省通办”。',
    keywords: ['残联', '残疾证', '残疾人证', '补证', '换证', '跨省通办', '12385'],
    sourceName: '中国残联 · 残疾人证办理', sourceUrl: 'https://www.cdpf.org.cn/fwpt1/cjrz2/', verifiedOn: expansionVerifiedOn },
  { id: 'weather-warning', group: 'service', name: '气象预警',
    url: 'https://app.gjzwfw.gov.cn/jmopen/webapp/html5/zhyjssxx/index.html',
    summary: '按地区查看暴雨、台风、雷电等气象灾害预警。',
    scope: '中国气象局发布的信息查询，不是报警、报灾或救援调度。',
    contactNotes: '核对预警的发布地区、发布时间和有效状态，以当地最新通知为准。',
    keywords: ['天气', '强降雨', '暴雪', '暴雨', '台风', '雷电', '灾害预警', '寒潮'],
    sourceName: '国家政务服务平台 · 中国气象局灾害预警', sourceUrl: 'https://app.gjzwfw.gov.cn/jmopen/webapp/html5/zhyjssxx/index.html', verifiedOn: expansionVerifiedOn },
  { id: 'consular-protection', group: 'service', name: '海外领事保护', phone: '+861012308',
    url: 'https://cs.mfa.gov.cn/zggmcgx/lsbhyxz/12308lbrx/202607/t20260713_11981004.html',
    summary: '中国公民在境外遇险或遇到突发事件时，联系外交部领保热线。',
    scope: '面向海外中国公民，领事协助不能替代所在国家或地区的报警和急救。',
    contactNotes: '有即时危险先拨当地应急电话。国际主号码不能接通时，可拨备用号码 +86-10-65612308。',
    keywords: ['12308', '国外遇险', '境外求助', '领事保护', '使领馆', '大使馆'],
    sourceName: '外交部 · 中国领事服务网', sourceUrl: 'https://cs.mfa.gov.cn/zggmcgx/lsbhyxz/12308lbrx/202607/t20260713_11981004.html', verifiedOn: expansionVerifiedOn },
  { id: 'transport-supervision', group: 'complaint', name: '交通运输投诉', phone: '12328',
    onlineContacts: [
      { kind: '微信小程序', name: '12328', instruction: '微信搜 12328，进入小程序后选择要办理的业务。' }
    ],
    summary: '反映出租车、公交、道路客运及水路运输服务问题。',
    scope: '交通运输服务监督，非道路事故报警或紧急救援；铁路、民航和邮政另有渠道。',
    contactNotes: '记录事发时间、地点、线路或车船号码，并说明希望解决的问题。',
    keywords: ['出租车', '公交车', '网约车', '客运', '拒载', '道路运输', '水运', '交通投诉'],
    sourceName: '福州市人民政府 · 12328 投诉方式', sourceUrl: 'https://www.fuzhou.gov.cn/zgfzhd/znhd/sjtysj/jtys/202507/t20250717_5049049.htm', verifiedOn: expansionVerifiedOn },
  { id: 'postal-appeal', group: 'complaint', name: '邮政快递申诉',
    url: 'https://sswz.spb.gov.cn/portal/home',
    onlineContacts: [
      { kind: '微信小程序', name: '邮政业消费者申诉', instruction: '微信搜「邮政业消费者申诉」，进入小程序。' }
    ],
    summary: '快件丢失、破损、延误或派送有争议，先找寄递企业；符合条件可向邮政管理部门申诉。',
    scope: '邮政、快递寄递服务质量争议，不处理网购商品本身的质量问题。',
    contactNotes: '对企业处理结果不满意，或投诉超过 7 日仍未得到处理，可带运单号、投诉记录及凭证向官方平台申诉。',
    taskPhrases: ['快递迟迟没到', '快递把包裹弄丢', '快递包裹破损'],
    keywords: ['快递投诉', '投诉快递', '快递丢了', '包裹', '丢件', '损毁', '派送', '物流', '邮政局', '运单'],
    sourceName: '武汉市邮政管理局 · 邮政快递用户投诉、申诉提示', sourceUrl: 'https://hb.spb.gov.cn/hubsyzglj/c104613/c104616/202503/ff2f2b180a004d2484888507eb1cf069.shtml', verifiedOn: expansionVerifiedOn },
  { ...marketSource, id: 'consumer-complaint', group: 'complaint', name: '消费投诉',
    summary: '购买商品或接受服务发生消费争议，希望解决自己的权益问题。',
    taskPhrases: ['商家不退款', '商家不给退款', '商家不给退钱', '商家拒绝退费', '网购退费', '网购退款', '退货不退款'],
    keywords: ['买东西', '退费', '退钱', '申请退款', '退款', '退货', '网购', '售后', '维权', '消费者'] },
  { ...marketSource, id: 'market-report', group: 'report', name: '市场监管举报',
    summary: '发现疑似违反市场监管规定的行为，向监管部门反映线索。',
    taskPhrases: ['举报假货', '举报虚假宣传', '举报卖假货', '举报商家卖假货', '举报商家虚假宣传', '举报价格欺诈', '举报食品安全问题'],
    keywords: ['假冒', '价格欺诈', '虚假宣传', '食品安全', '商家'] },
  { id: 'online-information', group: 'report', name: '网络违法和不良信息举报', phone: '12377',
    url: 'https://www.12377.cn/',
    onlineContacts: [
      { kind: '微信公众号', name: '国家网信办举报中心', instruction: '关注后，在公众号点「一键举报」。' },
      { kind: '举报邮箱', name: 'jubao@12377.cn', instruction: '复制邮箱，可在自己的邮件应用中发送。' }
    ],
    summary: '反映互联网违法和不良信息。是否受理由官方按举报类型判断。',
    scope: '中央网信办举报中心入口，不是紧急报警或追讨损失渠道', keywords: ['12377', '网络谣言', '网络侵权', '不良信息', '网信'],
    sourceName: '中央网信办举报中心 · 举报指南', sourceUrl: 'https://www.12377.cn/jbzn.html?tab=4', verifiedOn: expansionVerifiedOn },
  { id: 'discipline-12388', group: 'report', name: '纪检监察举报', phone: '12388',
    url: 'https://www.12388.gov.cn/',
    onlineContacts: [
      { kind: '微信公众号', name: '中央纪委国家监委网站', instruction: '公众号「四风」举报窗口，仅用于反映相关作风问题。' }
    ],
    summary: '按纪检监察受理范围反映违纪或涉嫌职务违法、职务犯罪的线索。',
    scope: '按举报对象和管辖范围选官方入口，不受理普通消费纠纷', keywords: ['纪委', '监察', '腐败', '检举', '职务违法'],
    sourceName: '中央纪委国家监委 · 检举举报渠道说明',
    sourceUrl: 'https://www.ccdi.gov.cn/yaowenn/202402/t20240227_330614.html', verifiedOn: expansionVerifiedOn },
  { id: 'petition-online', group: 'petition', name: '网上信访',
    url: 'https://wsxf.gjxfj.gov.cn/page/',
    onlineContacts: [
      { kind: '微信公众号', name: '国家信访局', instruction: '微信关注「国家信访局」，选择「网上信访」。' }
    ],
    summary: '查看国家信访局及各地网上信访入口。适用范围、材料要求以官方页面为准。',
    scope: '国家信访局官方导航，不代提交，不替代依法应走的其他程序', keywords: ['信访', '上访', '来访', '诉求', '网上投诉受理'],
    sourceName: '国家信访局 · 网上信访渠道', sourceUrl: 'https://www.gjxfj.gov.cn/gjxfj/xfgj/jjwsxf/webinfo/2019/12/1578987363690442.htm', verifiedOn: expansionVerifiedOn }
]
