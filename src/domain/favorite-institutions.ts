import { shallowRef } from 'vue'
import type { NearbyPlace } from './nearby-lookup'

const storageKey = 'civic-guide:favorite-institutions:v1'
const limit = 20
type PublicNumber = { phone: string; phonePurpose: string; phoneSourceUrl?: string; phonePublishedOn?: string }
export type FavoriteInstitution = PublicNumber & { id: string; name: string; address: string; pending?: PublicNumber }

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}
function text(value: unknown, max: number) {
  return typeof value === 'string' && value.length <= max ? value.trim() : ''
}
// Persist only the institution's published contact. Never spread POI/location objects into storage.
function publicNumber(value: Record<string, unknown>): PublicNumber | undefined {
  const phone = text(value.phone, 16)
  if (!/^(?:0\d{9,11}|1[3-9]\d{9}|[48]00\d{7})$/.test(phone)) return
  // The provider has already validated the source; recheck locally stored links before showing them.
  const source = text(value.phoneSourceUrl, 1024)
  const phoneSourceUrl = /^https:\/\/[a-z0-9.-]+\.gov\.cn\//i.test(source) || source === 'https://news.hubeidaily.net/mobile/c_2245062.html' ? source : undefined
  const date = text(value.phonePublishedOn, 10)
  return { phone, phonePurpose: phoneSourceUrl && text(value.phonePurpose, 100) || '机构电话',
    ...(phoneSourceUrl ? { phoneSourceUrl } : {}),
    ...(phoneSourceUrl && /^\d{4}-\d{2}-\d{2}$/.test(date) ? { phonePublishedOn: date } : {}) }
}
function snapshot(value: unknown): FavoriteInstitution | undefined {
  if (!record(value)) return
  const id = text(value.id, 160), name = text(value.name, 200), number = publicNumber(value)
  if (!id || !name || !number) return
  return { id, name, address: text(value.address, 360), ...number }
}
function read(): FavoriteInstitution[] {
  try {
    const stored: unknown = uni.getStorageSync(storageKey)
    if (!Array.isArray(stored)) return []
    const list: FavoriteInstitution[] = []
    for (const value of stored.slice(0, limit)) {
      const item = snapshot(value)
      if (!item || list.some(row => row.id === item.id)) continue
      const pending = record(value.pending) ? publicNumber(value.pending) : undefined
      if (pending && pending.phone !== item.phone) item.pending = pending
      list.push(item)
    }
    return list
  } catch { return [] }
}

export function useFavoriteInstitutions() {
  const favorites = shallowRef<FavoriteInstitution[]>([])
  function load() { favorites.value = read() }
  function clearSession() { favorites.value = [] }
  function persist(rows: FavoriteInstitution[]) {
    if (!rows.length) uni.removeStorageSync(storageKey)
    else uni.setStorageSync(storageKey, rows)
  }
  function save(rows: FavoriteInstitution[]) {
    try { persist(rows); favorites.value = rows; return true } catch { return false }
  }
  function isFavorite(id: string) { return favorites.value.some(row => row.id === id) }
  function remove(id: string) {
    const ok = save(favorites.value.filter(row => row.id !== id))
    if (!ok) uni.showToast({ title: '未能移除，请重试', icon: 'none' })
    return ok
  }
  function toggle(place: NearbyPlace) {
    if (isFavorite(place.id)) return remove(place.id) ? '已从常用机构移除' : '未能移除，请重试'
    const item = snapshot(place)
    if (!item) return '没有可保存的公开电话'
    if (favorites.value.length >= limit) return '最多保存 20 家，可先移除一家'
    return save([item, ...favorites.value]) ? '已加入常用机构' : '未能保存，请重试'
  }
  function reconcile(places: readonly NearbyPlace[]) {
    if (!favorites.value.length || !places.length) return
    let changed = false
    const rows = favorites.value.map(item => {
      const latest = snapshot(places.find(place => place.id === item.id))
      if (!latest) return item // Missing from a limited search does not mean closed or withdrawn.
      // A map-only response cannot overrule a number from a public directory.
      if ((item.phoneSourceUrl || item.pending?.phoneSourceUrl) && !latest.phoneSourceUrl) return item
      const { id, name, address, ...number } = latest
      let row: FavoriteInstitution
      if (number.phone === item.phone) row = { id, name, address: address || item.address, ...number }
      else row = { ...item, pending: number }
      if (JSON.stringify(row) === JSON.stringify(item)) return item
      changed = true
      return row
    })
    // Even with full/unavailable storage never allow a known superseded number for this session.
    if (changed && !save(rows)) favorites.value = rows
  }
  function confirmNumber(id: string) {
    const item = favorites.value.find(row => row.id === id)
    if (!item?.pending) return
    const next: FavoriteInstitution = { id: item.id, name: item.name, address: item.address, ...item.pending }
    if (!save(favorites.value.map(row => row.id === id ? next : row))) {
      uni.showToast({ title: '未能保存新号码，请重试', icon: 'none' })
    }
  }
  return { favorites, load, clearSession, isFavorite, toggle, remove, reconcile, confirmNumber }
}
