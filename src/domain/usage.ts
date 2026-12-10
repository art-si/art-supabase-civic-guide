import { channels, type Channel } from './channels'

const storageKey = 'civic-guide:usage:v1'
const orderKey = 'civic-guide:order:v1'
const knownIds = new Set(channels.map(channel => channel.id))
const pinned = channels.filter(channel => channel.group === 'emergency')
const defaultMovable = channels.filter(channel => channel.group !== 'emergency')
const movableIds = new Set(defaultMovable.map(channel => channel.id))
const recentLimit = 5

type Usage = { recent: string[] }
export const emptyUsage = (): Usage => ({ recent: [] })
export const defaultDirectoryOrder = () => defaultMovable.map(item => item.id)

export function readUsage(): Usage {
  try {
    const saved = uni.getStorageSync(storageKey) as Partial<Usage> | undefined
    const recent = Array.isArray(saved?.recent)
      ? [...new Set(saved.recent.filter(id => knownIds.has(id)))].slice(0, recentLimit) : []
    return { recent }
  } catch { return emptyUsage() }
}

export function saveUsage(usage: Usage) {
  try { uni.setStorageSync(storageKey, usage) } catch { /* Keep the current session useful. */ }
}

export function recordView(usage: Usage, item: Channel): Usage {
  return { recent: [item.id, ...usage.recent.filter(id => id !== item.id)].slice(0, recentLimit) }
}

export function saveDirectoryOrder(order: string[]): boolean {
  try { uni.setStorageSync(orderKey, order); return true } catch { return false }
}

export function readDirectoryOrder(): string[] {
  const defaults = defaultDirectoryOrder()
  try {
    const saved = uni.getStorageSync(orderKey) as unknown
    if (Array.isArray(saved)) {
      // New services append; retired IDs and duplicate entries cannot move existing tiles.
      return [...new Set([...saved.filter((id): id is string => typeof id === 'string' && movableIds.has(id)), ...defaults])]
    }
    const legacy = uni.getStorageSync(storageKey) as { counts?: Record<string, unknown> } | undefined
    if (!legacy?.counts) return defaults
    // Freeze the layout existing users already see, once. Future visits only affect history.
    const uses = (id: string): number => {
      const n = legacy.counts?.[id]
      return typeof n === 'number' && Number.isSafeInteger(n) && n > 0 ? Math.min(n, 9999) : 0
    }
    const oldOrder = defaults.sort((a, b) => uses(b) - uses(a))
    saveDirectoryOrder(oldOrder)
    return oldOrder
  } catch { return defaults }
}

export function arrangedDirectory(order: readonly string[]): Channel[] {
  return [...pinned, ...order.flatMap(id => defaultMovable.find(item => item.id === id) || [])]
}
