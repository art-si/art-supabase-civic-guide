import { channels, type Channel } from './channels'

export type DirectoryTab = 'all' | Channel['group']
export const channelGroupTitle: Record<Channel['group'], string> = {
  emergency: '紧急求助', service: '咨询办理', complaint: '投诉', report: '举报', petition: '信访'
}
export const directoryTabs: readonly { value: DirectoryTab; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'emergency', label: '紧急' },
  { value: 'service', label: '办事' },
  { value: 'complaint', label: '投诉' },
  { value: 'report', label: '举报' },
  { value: 'petition', label: '信访' }
]

const normalize = (value: string) => value.normalize('NFKC').trim().toLowerCase()

export function searchDirectory(
  query: string,
  category: DirectoryTab,
  labelFor: (item: Channel) => string | undefined,
  data: readonly Channel[] = channels
) {
  const input = normalize(query)
  const terms = input.split(/[\s,，、]+/).filter(Boolean)
  const visible = data.filter(item => category === 'all' || item.group === category)
  if (!terms.length) return visible

  // Search hotline numbers in their own fields, not in another service's disclaimer.
  const numberTerm = (term: string) => /^\+?\d+$/.test(term)
  const numberFields = (item: Channel) => [item.phone, ...item.keywords].filter(
    (value): value is string => Boolean(value && numberTerm(value))
  )
  if (terms.length === 1 && numberTerm(terms[0])) {
    const digits = terms[0]
    // Only exact emergency hotline numbers bypass the tab. Prefixes and ordinary numbers stay scoped.
    const urgent = data.filter(item => item.group === 'emergency' && item.phone === input)
    if (urgent.length) return urgent
    const exact = visible.filter(item => numberFields(item).includes(digits))
    return exact.length ? exact : visible.filter(item => numberFields(item).some(n => n.startsWith(digits)))
  }

  // Match short task aliases as a whole (火车票退费 is not a generic consumer refund).
  // Longer editorial examples can also occur inside a user's question; never relax numeric constraints.
  const task = input.replace(/[?？!！。]+$/g, '').replace(/^(?:请问[，,:：\s]*)?(?:我想要|我想|我要)?/, '')
    .replace(/(?:该怎么办|怎么办|找谁|怎么处理|打什么电话)[呢啊]?$/, '').trim()
  const allowTask = !terms.some(numberTerm)
  const direct: Channel[] = []
  const detail: Channel[] = []
  for (const item of visible) {
    const titles = normalize([item.name, labelFor(item), channelGroupTitle[item.group], ...item.keywords,
      ...(item.onlineContacts ?? []).flatMap(route => [route.kind, route.name])].join(' '))
    const notes = normalize([item.summary, item.scope, item.contactNotes, item.sourceName].join(' '))
    const matches = (term: string, includeNotes: boolean) => numberTerm(term)
      ? numberFields(item).includes(term)
      : titles.includes(term) || (includeNotes && notes.includes(term))
    const matchesTask = allowTask && (item.keywords.includes(task) || item.taskPhrases?.some(phrase => task === phrase || (phrase.length >= 4 && task.includes(phrase))))
    if (matchesTask || terms.every(term => matches(term, false))) direct.push(item)
    else if (terms.every(term => matches(term, true))) detail.push(item)
  }
  return direct.concat(detail)
}
